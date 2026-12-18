// MV3 service worker. Handles network proxying (with cache), wishlist deal polling, context menus.

import '../lib/itad.js';
import '../lib/alerts.js';
import '../lib/market.js';
import '../lib/steamdata.js';
import '../lib/playtime.js';
import '../lib/review-sample.js';
import '../lib/targets.js';
import '../lib/migrate.js';
import '../lib/health.js';
import { createScheduler } from './scheduler.js';

const SE = globalThis.SteamEnhancer;
const SETTINGS_KEY = 'se_settings_v1';
const DETECTED_COUNTRY_KEY = 'se_detected_country';

// Cache: one chrome.storage.local key per entry ("c:<cacheKey>"). Until 1.4.x
// the whole cache was a single object under se_bg_cache_v1, read-modified-
// written on every fetch — so parallel requests (a batched search page fires
// dozens) overwrote each other's entries and most results were never cached.
const CACHE_PREFIX = 'c:';
const LEGACY_CACHE_KEY = 'se_bg_cache_v1';
const CACHE_MAX_ENTRIES = 3000;

const localGet = (keys) => new Promise((res) => chrome.storage.local.get(keys, res));

async function cacheGet(key) {
  const k = CACHE_PREFIX + key;
  const e = (await localGet([k]))[k];
  if (!e || (e.expires && e.expires < Date.now())) return null;
  return e.value;
}
// The cache shares local storage's 10 MB with your notes, targets and histories. When a write finds it full, the
// cache gives way: expired answers go, then the older half, and the write is tried once more. Your own data is
// never what is removed.
async function cachePut(key, value, ttlMin) {
  const entry = { [CACHE_PREFIX + key]: { value, expires: Date.now() + (ttlMin || 60) * 60_000 } };
  // Leave room for your own data: past 8 MB in use (where the browser can say), the cache makes room first. At
  // most once in ten minutes, so a store that is full of your own data doesn't empty the cache on every answer.
  if (Date.now() - lastRoomCheck > 10 * 60_000) {
    lastRoomCheck = Date.now();
    let used = 0;
    try { used = await chrome.storage.local.getBytesInUse(null); } catch { /* not in this browser */ }
    if (used > 8 * 1024 * 1024) await cachePrune({ keep: 0.5 });
  }
  try {
    await chrome.storage.local.set(entry);
  } catch (e) {
    if (!/quota/i.test(String(e?.message || e))) throw e;
    await cachePrune({ keep: 0.5 });
    await chrome.storage.local.set(entry);
  }
}
let lastRoomCheck = 0;
async function cacheClear() {
  const all = await localGet(null);
  const keys = Object.keys(all).filter((k) => k.startsWith(CACHE_PREFIX));
  await chrome.storage.local.remove([...keys, LEGACY_CACHE_KEY]);
}
// Run from an alarm, not on every write: drop expired entries, then the
// soonest-expiring ones if we're still over the cap.
async function cachePrune({ keep = 1 } = {}) {
  const all = await localGet(null);
  const now = Date.now();
  const entries = Object.entries(all).filter(([k]) => k.startsWith(CACHE_PREFIX));
  const expired = entries.filter(([, e]) => !e?.expires || e.expires < now).map(([k]) => k);
  let live = entries.filter(([k]) => !expired.includes(k));
  const overflow = [];
  const max = Math.min(CACHE_MAX_ENTRIES, Math.floor(live.length * keep));
  if (live.length > max) {
    live.sort((a, b) => a[1].expires - b[1].expires);
    overflow.push(...live.slice(0, live.length - max).map(([k]) => k));
  }
  if (expired.length || overflow.length) await chrome.storage.local.remove([...expired, ...overflow]);
}

const LOCAL_SETTINGS_KEY = 'se_settings_local_v1';
async function getSettings() {
  const [sync, local] = await Promise.all([chrome.storage.sync.get([SETTINGS_KEY]), localGet([LOCAL_SETTINGS_KEY])]);
  const { sync: synced, local: own } = SE.migrate.splitSettings(sync[SETTINGS_KEY], local[LOCAL_SETTINGS_KEY]);
  return { ...synced, ...own };
}
const migrate = () => SE.migrate.run({ sync: chrome.storage.sync, local: chrome.storage.local }).catch((e) => console.warn('[SE] migration failed; it runs again next time', e));
// Same rule as SE.effectiveCountry in currency.js: Options override, else the
// country Steam last reported to a content script, else 'us'.
async function getCountry(settings) {
  const detected = (await localGet([DETECTED_COUNTRY_KEY]))[DETECTED_COUNTRY_KEY];
  return String(settings.countryOverride || '').trim().toLowerCase() || detected || 'us';
}

// IsThereAnyDeal's v2 API requires an API key on every endpoint this codebase
// uses (verified live — /games/lookup/v1, /games/prices/v3, /games/storelow/v2,
// /games/overview/v2 all return 403 "Missing api key" with none). The key is
// registered per-*application* (isthereanydeal.com/apps/my/, free), not a
// personal credential — but we still route it through a user-supplied Options
// field rather than baking one in, per this project's "no baked-in keys"
// convention, since we can't register an app on the user's behalf. Centralized
// here so every call site (content scripts via api.js, and this file's own
// alarm handlers) gets it automatically without passing it around.
async function withItadKey(url) {
  if (!url.startsWith('https://api.isthereanydeal.com/')) return url;
  const settings = await getSettings();
  const key = settings.itadApiKey;
  if (!key) return null; // signals "no key configured" to the caller
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}key=${encodeURIComponent(key)}`;
}

// Per-endpoint pacing (see scheduler.js). Requests matching a rule run one at a time, at least `gapMs` apart,
// across every tab. The market endpoints are the strict ones: Steam answers 429 after a couple dozen quick
// priceoverview calls and then blocks them for a while.
const RATE_RULES = [
  { lane: 'scm-market', gapMs: 2500, match: /^https:\/\/steamcommunity\.com\/market\/(priceoverview|pricehistory|itemordershistogram|orderbook)/ },
  { lane: 'store-appdetails', gapMs: 1500, match: /^https:\/\/store\.steampowered\.com\/api\/appdetails/ },
  { lane: 'itad', gapMs: 200, match: /^https:\/\/api\.isthereanydeal\.com\// },
  // One call per friend for "owned by friends": spread out, up to 100 of them.
  { lane: 'steam-owned', gapMs: 250, match: /^https:\/\/api\.steampowered\.com\/IPlayerService\/GetOwnedGames/ }
];
// storage.session outlives the worker but not the browser, which is how long a pause should last.
const PAUSE_KEY = 'se_paused';
const scheduler = createScheduler({
  rules: RATE_RULES,
  load: async () => (await chrome.storage.session.get([PAUSE_KEY]))[PAUSE_KEY],
  save: (v) => chrome.storage.session.set({ [PAUSE_KEY]: v })
});

// The user's Steam cookies go only to Steam's own hosts, decided by the
// parsed hostname over https — not a substring of the URL, which another
// host could carry in its path or query.
const STEAM_COOKIE_HOSTS = ['steampowered.com', 'steamcommunity.com'];
function sendsSteamCookies(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  return u.protocol === 'https:' &&
    STEAM_COOKIE_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
}

// Requests of one service wait for each other, so one that never ends would hold up all the rest.
const FETCH_TIMEOUT_MS = 20_000;

const REDUCERS = {
  orderbook: (d) => SE.marketMath.orderBookSummary(d),
  ownedgames: (d) => SE.steamData.ownedAppIds(d),
  library: (d) => SE.steamData.library(d),
  reviewSample: (d) => SE.reviewSample.reduce(d)
};

// `fresh` skips the cache and never shares an answer that was already on its way. `group` is the page that asked.
async function doFetchJson({ url, method = 'GET', headers, body, cacheKey, ttl, reduce, fresh, priority }, group = null) {
  if (cacheKey && !fresh) {
    const cached = await cacheGet(cacheKey);
    if (cached !== null) return { ok: true, data: cached, cached: true };
  }
  if (url.startsWith('https://api.isthereanydeal.com/')) {
    const keyedUrl = await withItadKey(url);
    if (!keyedUrl) return { ok: false, needsItadKey: true, error: 'No IsThereAnyDeal API key configured (Options → Prices & keys)' };
    url = keyedUrl;
  }
  return scheduler.submit({
    url, group, key: cacheKey && !fresh ? cacheKey : null, priority,
    run: async () => {
      try {
        const resp = await fetch(url, {
          method, headers, body,
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          credentials: sendsSteamCookies(url) ? 'include' : 'omit'
        });
        const ct = resp.headers.get('content-type') || '';
        let data = ct.includes('application/json') ? await resp.json() : await resp.text();
        // Everything cached here is JSON. A web page instead (a login or error page) is no answer: caching it
        // would hide the real one for as long as it lasts.
        if (resp.ok && cacheKey && typeof data === 'string') {
          noteNotJson(url);
          return { ok: false, status: resp.status, notJson: true, error: 'a page instead of data' };
        }
        if (resp.ok && REDUCERS[reduce]) data = REDUCERS[reduce](data);
        // A full store must not turn a good answer into a failure.
        if (resp.ok && cacheKey && data != null) await cachePut(cacheKey, data, ttl).catch((e) => console.warn('[SE] not cached', e));
        return { ok: resp.ok, status: resp.status, data, rateLimited: resp.status === 429, retryAfter: resp.headers.get('retry-after') };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    }
  });
}

// For the problem report: which service answered with a page, never the address asked for.
async function noteNotJson(url) {
  const list = (await localGet([SE.health.KEY]))[SE.health.KEY];
  await chrome.storage.local.set({ [SE.health.KEY]: SE.health.addMiss(list, { feature: 'page-instead-of-data', page: new URL(url).hostname, ts: Date.now() }) });
}

// One id per open page. Firefox has no documentId, so there it is the tab and frame.
const pageOf = (sender) => sender?.documentId || (sender?.tab ? `${sender.tab.id}/${sender.frameId}` : null);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (msg?.type === 'fetchJson') {
        sendResponse(await doFetchJson(msg, pageOf(sender)));
      } else if (msg?.type === 'pageGone') {
        scheduler.cancel(pageOf(sender));
        sendResponse({ ok: true });
      } else if (msg?.type === 'clearCache') {
        await cacheClear();
        sendResponse({ ok: true });
      } else if (msg?.type === 'getSettings') {
        sendResponse(await getSettings());
      } else if (msg?.type === 'openOptions') {
        // `hash` jumps to a section ("help"); openOptionsPage can't take one.
        if (/^[a-z]{1,20}$/.test(msg.hash || '')) {
          chrome.tabs.create({ url: chrome.runtime.getURL(`src/options/options.html#${msg.hash}`) });
        } else {
          chrome.runtime.openOptionsPage();
        }
        sendResponse({ ok: true });
      } else if (msg?.type === 'alertsMarkRead') {
        // Queued behind any history write in progress.
        historyWrite = historyWrite.then(async () => {
          const list = SE.alerts.markAllRead((await localGet([SE.alerts.KEY]))[SE.alerts.KEY]);
          await chrome.storage.local.set({ [SE.alerts.KEY]: list });
          updateBadge(list);
        });
        await historyWrite;
        sendResponse({ ok: true });
      } else if (msg?.type === 'notify') {
        notify('', msg.title || 'Steam Enhancer', msg.message || '');
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false, error: 'unknown message' });
      }
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
    }
  })();
  return true; // async
});

// Every alert goes into the history the popup shows (and the unread badge on
// the toolbar icon); a system notification pops up too unless it's quiet
// hours (Options). Ids of the form "se-app-<appid>-<n>" open that store page
// on click. History writes are queued so alerts from one run don't overwrite
// each other.
// Same {0}-placeholder convention as SE.t in content scripts (src/lib/i18n.js).
const t = (key, ...subs) => (chrome.i18n.getMessage(key) || key)
  .replace(/\{(\d)\}/g, (m, i) => (subs[i] != null ? String(subs[i]) : m));
const money = (amount, currency) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount).replace(/[\u200e\u200f\u061c]/g, '');
  } catch { return `${amount} ${currency || ''}`.trim(); }
};

// "Hades II · Steam: $14.99" — the notification (and the popup's history)
// has to say which game it's about.
const withGameName = (name, text) => (name ? `${name} · ${text}` : text);

let historyWrite = Promise.resolve();
function notify(id, title, message) {
  const appid = id.match(/^se-app-(\d+)-/)?.[1] || null;
  historyWrite = historyWrite.then(async () => {
    const settings = await getSettings();
    const list = (await localGet([SE.alerts.KEY]))[SE.alerts.KEY];
    const next = SE.alerts.add(list, { appid, title, message });
    await chrome.storage.local.set({ [SE.alerts.KEY]: next });
    updateBadge(next);
    if (SE.alerts.inQuietHours(new Date(), settings.quietHoursStart, settings.quietHoursEnd)) return;
    chrome.notifications.create(id, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title, message, priority: 1
    });
  }).catch((e) => console.warn('[SE] notify failed', e));
  return historyWrite;
}
function updateBadge(list) {
  const n = SE.alerts.unreadCount(list);
  chrome.action.setBadgeBackgroundColor({ color: '#5c7e10' });
  chrome.action.setBadgeText({ text: n ? String(Math.min(n, 99)) : '' });
}
let notifySeq = 0;
const appNotificationId = (appid) => `se-app-${appid}-${Date.now()}-${notifySeq++}`;
chrome.notifications.onClicked.addListener((id) => {
  const m = id.match(/^se-app-(\d+)-/);
  if (m) chrome.tabs.create({ url: `https://store.steampowered.com/app/${m[1]}/` });
  else if (id.startsWith('se-wishlist-digest-')) chrome.tabs.create({ url: 'https://store.steampowered.com/wishlist/' });
  chrome.notifications.clear(id);
});

// Alarms survive restarts in practice, but Chrome doesn't promise it — so
// check them on every startup as well as on install, and create only the
// missing ones. Creating one that exists restarts its clock: done on every
// start, a browser used for less than an hour at a time never polled.
const ALARMS = { 'se-wishlist-poll': 60, 'se-freepromo-poll': 120, 'se-pricealert-poll': 60, 'se-cache-prune': 60 * 6 };
// "2.0.10" > "2.0.9"; a downgrade (going back to an older version) is not an update to tell about.
function newerVersion(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
function ensureAlarms() {
  for (const [name, periodInMinutes] of Object.entries(ALARMS)) {
    chrome.alarms.get(name, (a) => { if (!a || a.periodInMinutes !== periodInMinutes) chrome.alarms.create(name, { periodInMinutes, delayInMinutes: 1 }); });
  }
}
chrome.runtime.onStartup.addListener(() => { ensureAlarms(); migrate(); openPendingWhatsNew(); });
let openingWhatsNew = null;
function openPendingWhatsNew() {
  // One at a time: browser start and the first window come together.
  openingWhatsNew = (openingWhatsNew || Promise.resolve()).then(openPendingOnce, openPendingOnce);
  return openingWhatsNew;
}
async function openPendingOnce() {
  const q = (await localGet(['se_whatsnew_pending'])).se_whatsnew_pending;
  if (typeof q !== 'string') return;
  // Taken off first, so browser start and the first window can't both open it; put back if there is no window yet.
  await chrome.storage.local.remove('se_whatsnew_pending');
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL(`src/whatsnew/whatsnew.html${q}`) });
  } catch { await chrome.storage.local.set({ se_whatsnew_pending: q }); }
}
chrome.windows?.onCreated.addListener(() => { openPendingWhatsNew(); });

chrome.runtime.onInstalled.addListener(async (details) => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'se-search-itad',
      title: t('ctxSearchItad'),
      contexts: ['selection', 'link']
    });
    chrome.contextMenus.create({
      id: 'se-search-steamdb',
      title: t('ctxSearchSteamDb'),
      contexts: ['selection', 'link']
    });
    chrome.contextMenus.create({
      id: 'se-search-protondb',
      title: t('ctxSearchProtonDb'),
      contexts: ['selection', 'link']
    });
  });
  ensureAlarms();
  // A failed migration must not keep the what's-new page from opening.
  try { await migrate(); } catch (e) { console.warn('[SE] migrate', e); }
  // The pre-1.5.0 single-object cache is dead weight now.
  chrome.storage.local.remove([LEGACY_CACHE_KEY, 'se_cache_v1']);

  const v = chrome.runtime.getManifest().version;
  // An update applied at browser start can come before there is a window to open a tab in: then the page waits
  // for the first window instead of being lost.
  const page = (q) => chrome.tabs.create({ url: chrome.runtime.getURL(`src/whatsnew/whatsnew.html${q}`) })
    .catch(() => chrome.storage.local.set({ se_whatsnew_pending: q }));
  // Chrome also says "install" when it loads an unpacked copy again at start-up; the data already kept tells a
  // real first install (nothing stored) from that.
  const seen = details.reason === 'install' ? (await chrome.storage.local.get('se_last_seen_version')).se_last_seen_version : null;
  if (details.reason === 'install' && !seen) {
    // First install: a welcome page, and the short tour on the first Steam page.
    await chrome.storage.local.set({ se_last_seen_version: v, se_show_onboarding: true });
    page('?welcome');
  } else if (details.reason === 'update' && details.previousVersion && newerVersion(v, details.previousVersion)) {
    // Every update, a patch too, opens the what's-new page, and the popup shows a short summary until closed.
    // A reload of the same version during development opens nothing.
    await chrome.storage.local.set({ se_last_seen_version: v, se_show_changelog: false, se_update_summary: { version: v, from: details.previousVersion, open: true } });
    page(`?from=${encodeURIComponent(details.previousVersion)}`);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  if (command === 'toggle-panel') {
    chrome.tabs.sendMessage(tab.id, { type: 'togglePanel' });
  } else if (command === 'open-wishlist') {
    chrome.tabs.create({ url: 'https://store.steampowered.com/wishlist/' });
  } else if (command === 'open-itad') {
    const url = tab.url || '';
    const m = url.match(/\/app\/(\d+)/);
    if (m) chrome.tabs.create({ url: `https://isthereanydeal.com/search/?q=${m[1]}` });
    else chrome.tabs.create({ url: 'https://isthereanydeal.com/' });
  }
});

chrome.contextMenus.onClicked.addListener((info) => {
  const q = encodeURIComponent((info.selectionText || info.linkUrl || '').slice(0, 200));
  if (!q) return;
  let url = '';
  if (info.menuItemId === 'se-search-itad') url = `https://isthereanydeal.com/search/?q=${q}`;
  else if (info.menuItemId === 'se-search-steamdb') url = `https://steamdb.info/search/?a=app&q=${q}`;
  else if (info.menuItemId === 'se-search-protondb') url = `https://www.protondb.com/search?q=${q}`;
  if (url) chrome.tabs.create({ url });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'se-freepromo-poll') return handleFreePromoPoll();
  if (alarm.name === 'se-pricealert-poll') return handlePriceAlertPoll();
  if (alarm.name === 'se-wishlist-poll') return handleWishlistPoll();
  if (alarm.name === 'se-cache-prune') return cachePrune();
});

// appid → ITAD game id for each appid (each lookup cached 24h), then ONE
// prices call for all of them. Returns Map<appid, deal|null> or null when no
// ITAD key is configured.
async function bestDealsFor(appids, country, { nondeals, withLows = false }) {
  const lookups = await Promise.all(appids.map(async (appid) => {
    const r = await doFetchJson({
      priority: 'background',
      url: `https://api.isthereanydeal.com/games/lookup/v1?appid=${encodeURIComponent(appid)}`,
      cacheKey: `itadlookup:${appid}`, ttl: 60 * 24
    });
    if (r?.needsItadKey) return { appid, needsKey: true };
    const game = r?.ok ? SE.itad.gameFromLookup(r.data) : null;
    return { appid, id: game?.id || null, title: game?.title || null };
  }));
  if (lookups.some((l) => l.needsKey)) return null;
  const resolved = lookups.filter((l) => l.id);
  const out = new Map();
  // ITAD's prices endpoint takes at most 200 ids per call.
  for (let i = 0; i < resolved.length; i += 200) {
    const chunk = resolved.slice(i, i + 200);
    const prices = await doFetchJson({
      priority: 'background',
      url: `https://api.isthereanydeal.com/games/prices/v3?country=${encodeURIComponent(country)}&capacity=4&nondeals=${nondeals}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chunk.map((l) => l.id))
    });
    // A failed call leaves these apps out: "no answer" isn't "no deal", and
    // reading it as one made the wishlist poll forget which deals it had
    // already announced, then announce them all again on the next run.
    if (!prices?.ok) continue;
    // Steam's historical low, for the near-low alert (one more batched call).
    const lows = withLows ? await doFetchJson({
      priority: 'background',
      url: `https://api.isthereanydeal.com/games/storelow/v2?country=${encodeURIComponent(country)}&shops=61`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chunk.map((l) => l.id))
    }) : null;
    for (const { appid, id, title } of chunk) {
      const deal = SE.itad.bestDeal(prices?.data, id);
      out.set(appid, deal && { ...deal, title, low: lows?.ok ? SE.itad.storeLow(lows.data, id) : null });
    }
  }
  return out;
}

// Upper bound on how many apps one alarm run checks. ITAD lookups are cached
// for a day and the prices call is batched (200 per request), so after the
// first run this is ~1 lookup-free request per 200 games.
const MAX_POLLED_APPS = 500;

// Games the user muted in the wishlist panel: { appid: true }. No alerts of any kind for them.
const MUTED_KEY = 'se_alert_muted';

// The whole wishlist (up to MAX_POLLED_APPS), from the dynamic-store ids the
// content script captured into se_collections. Each deal is announced once:
// again only if it gets deeper, and forgotten once it ends, so the hourly
// alarm doesn't repeat the same sale every hour (as 1.4.x did).
async function handleWishlistPoll() {
  const settings = await getSettings();
  if (!settings.notifyWishlistDeals) return;
  try {
    const coll = (await localGet(['se_collections'])).se_collections;
    if (!coll?.wishlist?.length) return;
    const country = await getCountry(settings);
    const threshold = Number(settings.wishlistDealThreshold || 25);
    const nearPct = Math.max(0, Number(settings.alertNearLowPct) || 0);
    const deals = await bestDealsFor(coll.wishlist.slice(0, MAX_POLLED_APPS).map(String), country, { nondeals: false, withLows: nearPct > 0 });
    if (!deals) return;
    const muted = (await localGet([MUTED_KEY]))[MUTED_KEY] || {};

    const SEEN_KEY = 'se_wishlist_deal_notified';
    const seen = (await localGet([SEEN_KEY]))[SEEN_KEY] || {};
    const fresh = [];
    for (const [appid, deal] of deals) {
      // A muted game gets no alerts; forgetting it here means unmuting during a sale announces it once.
      if (muted[appid]) { delete seen[appid]; continue; }
      if (!deal || !(deal.cut >= threshold)) { delete seen[appid]; continue; }
      if (deal.cut > (seen[appid] || 0)) fresh.push([appid, deal]);
    }
    // Deepest cuts first. One game: its own notification (a click opens it). More: one digest that lists them,
    // instead of a notification each (a click opens the wishlist, where the table shows them all).
    fresh.sort((a, b) => b[1].cut - a[1].cut);
    if (fresh.length === 1) {
      const [appid, deal] = fresh[0];
      notify(appNotificationId(appid), t('notifWishlistDeal', deal.cut),
        withGameName(deal.title, `${deal.shop || 'Steam'}: ${money(deal.price, deal.currency)}`));
    } else if (fresh.length > 1) {
      notify(`se-wishlist-digest-${Date.now()}`, t('notifWishlistDigest', fresh.length), SE.alerts.digest(
        fresh.map(([, d]) => ({ title: d.title, cut: d.cut, price: money(d.price, d.currency) })), 3, (n) => t('notifAndMore', n)));
    }
    for (const [appid, deal] of fresh) seen[appid] = deal.cut;
    chrome.storage.local.set({ [SEEN_KEY]: seen });

    // Near the historical low (opt-in): games under the deal threshold whose
    // price is within nearPct% of Steam's lowest ever. Announced once, and
    // again only if the price goes lower.
    if (nearPct > 0) {
      const NEAR_KEY = 'se_wishlist_near_notified';
      const nearSeen = (await localGet([NEAR_KEY]))[NEAR_KEY] || {};
      const freshNear = [];
      for (const [appid, deal] of deals) {
        const near = !muted[appid] && deal && !(deal.cut >= threshold) && deal.low && deal.low.currency === deal.currency
          && SE.alerts.nearLow(deal.price, deal.low.price, nearPct);
        if (!near) { delete nearSeen[appid]; continue; }
        if (SE.alerts.shouldAnnounceNear(nearSeen[appid], deal.price)) freshNear.push([appid, deal]);
      }
      for (const [appid, deal] of freshNear.slice(0, 3)) {
        notify(appNotificationId(appid), t('notifNearLow'),
          withGameName(deal.title, t('notifNearLowMsg', money(deal.price, deal.currency), money(deal.low.price, deal.low.currency || deal.currency))));
        nearSeen[appid] = deal.price;
      }
      chrome.storage.local.set({ [NEAR_KEY]: nearSeen });
    }
  } catch (e) {
    console.warn('[SE] wishlist poll failed', e);
  }
}

// Free-for-a-limited-time promo tracker. Uses Steam's own featuredcategories
// feed (the same one the store front page itself reads) and looks for fully
// free (100%-off) items in the specials list. We remember which promo ids
// we've already notified about so re-running the alarm doesn't repeat itself.
async function handleFreePromoPoll() {
  const settings = await getSettings();
  if (!settings.notifyFreePromos) return;
  try {
    const country = await getCountry(settings);
    const r = await doFetchJson({
      priority: 'background',
      url: `https://store.steampowered.com/api/featuredcategories?cc=${country}&l=english`,
      cacheKey: `featured:${country}`, ttl: 60
    });
    const items = r?.data?.specials?.items || [];
    const freebies = items.filter((i) => i.discount_percent === 100);
    if (!freebies.length) return;

    const SEEN_KEY = 'se_seen_free_promos';
    const seen = new Set((await localGet([SEEN_KEY]))[SEEN_KEY] || []);
    let notified = 0;
    // Three at a time; the rest stay unseen and come on the next run, not marked seen without a word.
    for (const item of freebies) {
      if (seen.has(item.id) || notified >= 3) continue;
      seen.add(item.id);
      notify(appNotificationId(item.id), t('notifFreePromo'), item.name);
      notified++;
    }
    chrome.storage.local.set({ [SEEN_KEY]: [...seen].slice(-300) });
  } catch (e) {
    console.warn('[SE] free-promo poll failed', e);
  }
}

// Store-page price alerts. Reuses the same se_wishlist_targets map that
// wishlist.js's per-row "alert me at" inputs write to — app.js also writes
// into it now, so a target set from either the wishlist or a store page works
// the same way. We track a per-appid "already notified" flag so we only
// notify once per dip below target, resetting it once the price rises again.
async function handlePriceAlertPoll() {
  const settings = await getSettings();
  if (!settings.notifyStorePriceAlerts) return;
  try {
    const targets = (await localGet(['se_wishlist_targets'])).se_wishlist_targets || {};
    const appids = Object.keys(targets).filter((a) => SE.targets.read(targets[a])).slice(0, MAX_POLLED_APPS);
    if (!appids.length) return;

    const country = await getCountry(settings);
    const deals = await bestDealsFor(appids, country, { nondeals: true });
    if (!deals) return;
    const muted = (await localGet([MUTED_KEY]))[MUTED_KEY] || {};
    const NOTIFIED_KEY = 'se_price_alert_notified';
    const notifiedState = (await localGet([NOTIFIED_KEY]))[NOTIFIED_KEY] || {};
    const adopt = {}; // targets from before 2.0.0 get the currency they are first compared in
    let sent = 0;

    for (const [appid, deal] of deals) {
      if (deal?.price == null || muted[appid]) continue;
      const target = SE.targets.read(targets[appid]);
      const state = SE.targets.check(target, deal.price, deal.currency);
      // Another currency (the store country changed): paused, and the store page and wishlist say so.
      if (state === 'otherCurrency' || state === 'unknown') continue;
      if (!target.currency) adopt[appid] = { amount: target.amount, currency: deal.currency };
      if (state === 'hit') {
        if (!notifiedState[appid]) {
          // Over this run's cap: leave it un-flagged so the next run reports it.
          if (sent >= 3) continue;
          notify(appNotificationId(appid), t('notifPriceAlert'),
            withGameName(deal.title, t('notifPriceAlertMsg', money(deal.price, deal.currency), deal.shop || 'Steam', money(target.amount, deal.currency))));
          sent++;
        }
        notifiedState[appid] = true;
      } else {
        notifiedState[appid] = false;
      }
    }
    chrome.storage.local.set({ [NOTIFIED_KEY]: notifiedState });
    if (Object.keys(adopt).length) {
      // Read again: a target may have been changed while the prices were on their way.
      const now = (await localGet([SE.targets.KEY]))[SE.targets.KEY] || {};
      for (const [a, t2] of Object.entries(adopt)) { const c = SE.targets.read(now[a]); if (c && !c.currency && c.amount === t2.amount) now[a] = t2; }
      await chrome.storage.local.set({ [SE.targets.KEY]: now });
    }
  } catch (e) {
    console.warn('[SE] price-alert poll failed', e);
  }
}
