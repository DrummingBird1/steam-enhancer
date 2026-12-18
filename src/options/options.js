// Options page. Every setting is described once in SECTIONS below and the
// page is generated from it: side navigation, search, rows, presets. Changes
// save as you make them. Defaults and the read/merge/write logic live in
// src/lib/storage.js (loaded first by options.html).
const store = window.SteamEnhancer.storage;
const t = (key, ...subs) => (chrome.i18n.getMessage(key) || key)
  .replace(/\{(\d)\}/g, (m, i) => (subs[i] != null ? String(subs[i]) : m));

// Row types: toggle (checkbox), text, number, time, textarea, html (static
// content), actions (buttons). `label`/`hint` are i18n keys; a toggle's label
// defaults to `opt_<key>`.
const toggles = (...keys) => keys.map((key) => ({ type: 'toggle', key }));
const SECTIONS = [
  {
    id: 'prices', title: 'optSecPrices', items: [
      { type: 'text', key: 'itadApiKey', label: 'optItadKey', hint: 'optItadKeyHint', highlight: true, placeholder: 'optItadKeyPlaceholder', secret: true, check: checkItadKey },
      { type: 'text', key: 'countryOverride', label: 'optCountry', hint: 'optCountryHint', maxlength: 2, placeholder: 'optAuto', lower: true },
      { type: 'text', key: 'displayCurrency', label: 'optDisplayCurrency', hint: 'optDisplayCurrencyHint', maxlength: 3, upper: true },
      { type: 'text', key: 'regionalCountries', label: 'optRegions', hint: 'optRegionsHint', maxlength: 80, placeholder: 'optAuto', lower: true },
      ...toggles('showLowestPrice', 'showPriceHistory', 'showRegionalPricing', 'showStorePriceAlerts', 'showBundleSavings')
    ]
  },
  {
    id: 'store', title: 'optSecStore', items: toggles(
      'showSteamDBLink', 'showProtonDB', 'showDeckBadge', 'showHowLongToBeat', 'showPlayersOnline', 'showAchievementStats',
      'showDlcCheck', 'showPricePerHour', 'showReviewCompare', 'showCardSetValue', 'showReviewBreakdown', 'showLiveReviewFilters', 'showBestReview',
      'showReviewBombDetector')
  },
  {
    id: 'lists', title: 'optSecLists', items: toggles(
      'highlightOwned', 'highlightWishlist', 'highlightIgnored', 'hideOwnedInSearch', 'hideIgnoredInSearch',
      'enableWishlistExport')
  },
  {
    id: 'market', title: 'optSecMarket', items: toggles(
      'enableMarketTools', 'showBuyOrderHelper', 'enableInventoryTools', 'enableQuickSell', 'showTileSortGroup',
      'enableTradeOfferTools', 'showTradeHistory', 'showMarketLedger')
  },
  {
    id: 'community', title: 'optSecCommunity', items: [
      ...toggles('showLibraryValue', 'showLibraryInsights', 'showBadgeTracker', 'showMediaShortcuts', 'showFriendsOwnership'),
      { type: 'text', key: 'steamWebApiKey', label: 'optSteamKey', hint: 'optSteamKeyHint', secret: true },
      { type: 'number', key: 'friendsToCheck', label: 'optFriendsToCheck', hint: 'optFriendsToCheckHint', min: 5, max: 100 }
    ]
  },
  {
    id: 'notify', title: 'optSecNotify', items: [
      ...toggles('notifyWishlistDeals', 'notifyStorePriceAlerts', 'notifyFreePromos'),
      { type: 'number', key: 'wishlistDealThreshold', label: 'optDealThreshold', min: 1, max: 99 },
      { type: 'number', key: 'alertNearLowPct', label: 'optNearLow', hint: 'optNearLowHint', min: 0, max: 50 },
      { type: 'time', key: 'quietHoursStart', label: 'optQuietFrom', hint: 'optQuietHint' },
      { type: 'time', key: 'quietHoursEnd', label: 'optQuietTo' }
    ]
  },
  {
    id: 'advanced', title: 'optSecAdvanced', items: [
      ...toggles('showFab', 'showFloatingTools', 'compactMode'),
      { type: 'textarea', key: 'customCss', label: 'optCustomCss', hint: 'optCustomCssHint' }
    ]
  },
  {
    id: 'presets', title: 'optSecPresets', items: [
      { type: 'html', hint: 'optPresetsHint' },
      { type: 'actions', buttons: [['presetMinimal', () => applyPreset('minimal')], ['presetDeals', () => applyPreset('deals')],
        ['presetTrader', () => applyPreset('trader')], ['presetEverything', () => applyPreset('everything')]] }
    ]
  },
  {
    id: 'help', title: 'optSecHelp', items: [
      { type: 'html', hint: 'optHelpHint' },
      { type: 'report' }
    ]
  },
  {
    id: 'shortcuts', title: 'optSecShortcuts', items: [
      { type: 'shortcuts' }
    ]
  },
  {
    id: 'backup', title: 'optSecBackup', items: [
      { type: 'html', hint: 'optBackupHint' },
      { type: 'includeKeys' },
      { type: 'actions', buttons: [['optExport', exportAll], ['optImport', () => document.getElementById('import-file').click()],
        ['optClearCache', clearCache], ['optClearBlocklist', clearBlocklist], ['optReset', resetAll, 'danger']] }
    ]
  }
];

const ALL_TOGGLES = SECTIONS.flatMap((s) => s.items.filter((i) => i.type === 'toggle').map((i) => i.key));

// Presets only flip toggles; keys, country and the like are left alone.
const UI_TOGGLES = ['showFab', 'showFloatingTools']; // part of every preset: they're about layout, not features
const PRESETS = {
  minimal: [...UI_TOGGLES, 'showLowestPrice', 'showPriceHistory', 'highlightOwned', 'highlightWishlist', 'highlightIgnored',
    'hideIgnoredInSearch', 'showProtonDB', 'enableWishlistExport'],
  deals: [...UI_TOGGLES, 'showLowestPrice', 'showPriceHistory', 'showRegionalPricing', 'showStorePriceAlerts', 'showBundleSavings',
    'highlightOwned', 'highlightWishlist', 'highlightIgnored', 'hideOwnedInSearch', 'hideIgnoredInSearch',
    'enableWishlistExport', 'notifyWishlistDeals', 'notifyStorePriceAlerts', 'notifyFreePromos', 'showReviewBreakdown',
    'showReviewBombDetector', 'showProtonDB', 'showSteamDBLink'],
  trader: [...UI_TOGGLES, 'showLowestPrice', 'showPriceHistory', 'highlightOwned', 'highlightWishlist', 'enableMarketTools',
    'showBuyOrderHelper', 'enableInventoryTools', 'enableQuickSell', 'showTileSortGroup', 'enableTradeOfferTools',
    'showTradeHistory', 'showCardSetValue', 'showBadgeTracker'],
  // Everything except what needs your own Steam Web API key.
  everything: ALL_TOGGLES.filter((k) => k !== 'showFriendsOwnership')
};

// ---- rendering --------------------------------------------------------------

const el = (tag, attrs, ...kids) => {
  const n = document.createElement(tag);
  // `attrs || {}`, not a default parameter: callers pass null, which defaults don't cover.
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v != null && v !== false) n.setAttribute(k, v);
  }
  n.append(...kids.filter((x) => x != null));
  return n;
};

// Hints may contain a link: "…at [isthereanydeal.com/apps/my/](https://…) and…"
function hintNode(key) {
  const text = t(key);
  const p = el('p', { class: 'hint' });
  let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g)) {
    p.append(text.slice(last, m.index), el('a', { href: m[2], target: '_blank', rel: 'noopener' }, m[1]));
    last = m.index + m[0].length;
  }
  p.append(text.slice(last));
  return p;
}

const inputs = new Map();

// The diagnostic report, shown in full so the user reads what they copy.
// Built from settings (toggles and numbers only), the version and the
// remembered "tool couldn't find its place" misses. Nothing is sent anywhere.
function renderReport() {
  const box = el('textarea', { class: 'report', rows: 10, readonly: true, 'aria-label': t('healthReport'), spellcheck: 'false' });
  const status = el('span', { class: 'status' });
  (async () => {
    const SE = window.SteamEnhancer;
    box.value = SE.health.diagnostics({
      version: chrome.runtime.getManifest().version,
      userAgent: navigator.userAgent,
      language: chrome.i18n.getUILanguage?.(),
      settings: await store.getAll(),
      defaults: store.DEFAULTS,
      misses: await SE.health.read(),
      now: Date.now()
    });
  })();
  const copy = el('button', { onclick: async () => {
    await navigator.clipboard.writeText(box.value);
    status.textContent = t('optReportCopied');
    setTimeout(() => { status.textContent = ''; }, 2500);
  } }, t('optReportCopy'));
  const issue = el('button', { class: 'ghost', onclick: () => window.open('https://github.com/DrummingBird1/steam-enhancer/issues/new', '_blank', 'noopener') }, t('optReportIssue'));
  return el('div', { class: 'row-static report-box' }, box, el('div', { class: 'actions' }, copy, issue, status));
}

// The keyboard shortcuts as the browser has them now (the user may have changed them), and where to change them.
function renderShortcuts() {
  const list = el('ul', { class: 'shortcuts' });
  chrome.commands.getAll().then((cmds) => {
    for (const c of cmds) {
      if (!c.description) continue;
      list.append(el('li', null, el('kbd', null, c.shortcut || t('optShortcutNone')), ' ', c.description));
    }
  }).catch(() => {});
  const change = el('button', { class: 'ghost', onclick: () => {
    // Firefox has its own page for it; Chrome and Edge open their shortcuts page.
    if (chrome.commands.openShortcutSettings) chrome.commands.openShortcutSettings();
    else chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }).catch(() => {});
  } }, t('optShortcutChange'));
  return el('div', { class: 'row-static' }, list, el('div', { class: 'actions' }, change));
}

function renderRow(item) {
  if (item.type === 'report') return renderReport();
  if (item.type === 'shortcuts') return renderShortcuts();
  // Not a setting: read once, when exporting.
  if (item.type === 'includeKeys') return el('div', { class: 'row-static' }, el('label', null, el('input', { type: 'checkbox', id: 'include-keys' }), ' ', t('optIncludeKeys')));
  if (item.type === 'html') return el('div', { class: 'row-static' }, hintNode(item.hint));
  if (item.type === 'actions') {
    return el('div', { class: 'actions' }, ...item.buttons.map(([label, fn, cls]) =>
      el('button', { class: cls || null, onclick: fn }, t(label))));
  }
  const label = t(item.label || `opt_${item.key}`);
  let input;
  if (item.type === 'toggle') {
    input = el('input', { type: 'checkbox' });
    input.addEventListener('change', () => save({ [item.key]: input.checked }));
    const row = el('label', { class: 'row toggle' }, input, el('span', null, label));
    row.dataset.search = `${label} ${item.key}`.toLowerCase();
    inputs.set(item.key, input);
    return row;
  }
  if (item.type === 'textarea') input = el('textarea', { rows: 6, spellcheck: 'false' });
  else {
    input = el('input', {
      type: item.type === 'number' ? 'number' : item.type === 'time' ? 'time' : (item.secret ? 'password' : 'text'),
      maxlength: item.maxlength, min: item.min, max: item.max,
      placeholder: item.placeholder ? t(item.placeholder) : null, autocomplete: 'off', spellcheck: 'false'
    });
  }
  const read = () => {
    let v = input.value.trim();
    if (item.type === 'number') return Number(v) || store.DEFAULTS[item.key];
    if (item.type === 'textarea') return input.value;
    if (item.lower) v = v.toLowerCase();
    if (item.upper) v = v.toUpperCase();
    return v;
  };
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => save({ [item.key]: read() }), 500); });
  input.addEventListener('change', () => { clearTimeout(timer); save({ [item.key]: read() }); });
  inputs.set(item.key, input);

  const field = [input];
  if (item.secret) {
    const show = el('button', { class: 'ghost', type: 'button' }, t('optShow'));
    show.addEventListener('click', () => {
      input.type = input.type === 'password' ? 'text' : 'password';
      show.textContent = t(input.type === 'password' ? 'optShow' : 'optHide');
    });
    field.push(show);
  }
  if (item.check) field.push(el('button', { class: 'ghost', type: 'button', onclick: () => { clearTimeout(timer); item.check(read()); } }, t('optCheckKey')));
  const row = el('div', { class: `row field${item.highlight ? ' highlight' : ''}` },
    el('label', null, el('span', { class: 'field-label' }, label), el('span', { class: 'field-input' }, ...field)),
    item.hint ? hintNode(item.hint) : null);
  row.dataset.search = `${label} ${item.hint ? t(item.hint) : ''} ${item.key}`.toLowerCase();
  return row;
}

function render() {
  const nav = document.getElementById('nav');
  const main = document.getElementById('sections');
  for (const s of SECTIONS) {
    nav.appendChild(el('a', { href: `#${s.id}`, 'data-section': s.id }, t(s.title)));
    main.appendChild(el('section', { id: s.id },
      el('h2', null, t(s.title)),
      ...s.items.map(renderRow)));
  }
}

async function load() {
  const cfg = await store.getAll();
  for (const [key, input] of inputs) {
    if (input.type === 'checkbox') input.checked = !!cfg[key];
    else input.value = cfg[key] ?? '';
  }
}

// ---- saving -------------------------------------------------------------------

let statusTimer;
function flash(msg, isError) {
  const s = document.getElementById('status');
  s.textContent = msg;
  s.classList.toggle('error', !!isError);
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { s.textContent = ''; }, isError ? 6000 : 1500);
}

async function save(patch) {
  try {
    await store.set(patch);
    flash(t('optSaved'));
  } catch (err) {
    // chrome.storage.sync has an 8KB-per-item quota for the synced settings.
    flash(t('optSaveFailed', err.message), true);
  }
}

async function applyPreset(name) {
  const on = new Set(PRESETS[name]);
  if (!window.confirm(t('optPresetConfirm', t(`preset${name[0].toUpperCase()}${name.slice(1)}`)))) return;
  await save(Object.fromEntries(ALL_TOGGLES.map((k) => [k, on.has(k)])));
  await load();
}

async function resetAll() {
  if (!window.confirm(t('optResetConfirm'))) return;
  const { itadApiKey, steamWebApiKey } = await store.getAll();
  await store.reset();
  await store.set({ itadApiKey, steamWebApiKey });
  await load();
  flash(t('optResetDone'));
}

function clearCache() {
  chrome.runtime.sendMessage({ type: 'clearCache' }, () => flash(t('optCacheCleared')));
}

async function clearBlocklist() {
  if (!window.confirm(t('optClearBlocklistConfirm'))) return;
  await chrome.storage.local.set({ se_blocklist_v1: [] });
  flash(t('optBlocklistCleared'));
}

// ---- backup -------------------------------------------------------------------

// Everything the user made: settings plus notes, alert prices, blocklist,
// price/trade/inventory history, alert history. Not the network cache
// ("c:" keys) or per-browser bookkeeping, which rebuild themselves.
const NOT_BACKED_UP = /^(c:|se_show_|se_last_seen_version$|se_detected_country$|se_wallet_currency$|se_collections$|se_item_nameids$|se_schema$|se_before_2_0$|se_bg_cache_v1$|se_cache_v1$|se_update_summary$|se_whatsnew_pending$|fx:)/;

const KEY_FIELDS = ['itadApiKey', 'steamWebApiKey'];
const LOCAL_SETTINGS = 'se_settings_local_v1', SYNC_SETTINGS = 'se_settings_v1';

// Saves the key and asks IsThereAnyDeal one question with it, so a typo shows up here and not as missing prices.
async function checkItadKey(key) {
  await save({ itadApiKey: key });
  if (!key) { flash(t('optKeyMissing'), true); return; }
  flash(t('optKeyChecking'));
  const r = await chrome.runtime.sendMessage({ type: 'fetchJson', url: 'https://api.isthereanydeal.com/games/lookup/v1?appid=620', priority: 'click' });
  if (r?.ok && r.data?.found) flash(t('optKeyWorks'));
  else if (r?.status === 401 || r?.status === 403) flash(t('optKeyRejected'), true);
  else flash(t('optKeyNoAnswer'), true);
}

async function exportAll() {
  const withKeys = document.getElementById('include-keys').checked;
  const sync = await chrome.storage.sync.get(null);
  const local = Object.fromEntries(Object.entries(await chrome.storage.local.get(null))
    .filter(([k]) => !NOT_BACKED_UP.test(k)));
  if (!withKeys) {
    for (const box of [local[LOCAL_SETTINGS], sync[SYNC_SETTINGS]]) for (const k of KEY_FIELDS) if (box) delete box[k];
  }
  const payload = { __steam_enhancer: 2, version: chrome.runtime.getManifest().version, exported: new Date().toISOString(), sync, local };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  a.download = `steam-enhancer-backup-${payload.exported.slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  flash(t(withKeys ? 'optExportedKeys' : 'optExported'));
}

document.getElementById('import-file').addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f) return;
  try {
    const obj = JSON.parse(await f.text());
    if (!obj.__steam_enhancer) throw new Error(t('optNotABackup'));
    if (!window.confirm(t('optImportConfirm'))) return;
    // Read before anything is overwritten, wherever the keys are now.
    const mine = await store.getAll();
    // Works for 1.4.x exports too (same sync/local shape, fewer local keys).
    if (obj.sync && typeof obj.sync === 'object') {
      // A backup without keys keeps the synced 1.x copy of them: another computer may still read it.
      const raw = (await chrome.storage.sync.get(SYNC_SETTINGS))[SYNC_SETTINGS] || {};
      const sync = { ...obj.sync };
      if (sync[SYNC_SETTINGS] && typeof sync[SYNC_SETTINGS] === 'object') {
        const s = { ...sync[SYNC_SETTINGS] };
        for (const k of window.SteamEnhancer.migrate.LEGACY_SYNCED) if (!s[k] && raw[k]) s[k] = raw[k];
        sync[SYNC_SETTINGS] = s;
      }
      await chrome.storage.sync.set(sync);
    }
    if (obj.local && typeof obj.local === 'object') {
      const local = Object.fromEntries(Object.entries(obj.local).filter(([k]) => !NOT_BACKED_UP.test(k)));
      // A backup made without keys must not erase the ones typed into this browser.
      const box = { ...(local[LOCAL_SETTINGS] || {}) };
      for (const k of KEY_FIELDS) if (!box[k] && mine[k] && !obj.sync?.[SYNC_SETTINGS]?.[k]) box[k] = mine[k];
      local[LOCAL_SETTINGS] = box;
      await chrome.storage.local.set(local);
    }
    await window.SteamEnhancer.migrate.run({ sync: chrome.storage.sync, local: chrome.storage.local });
    await load();
    flash(t('optImported'));
  } catch (err) {
    flash(t('optImportFailed', err.message), true);
  }
});

// ---- search & navigation ------------------------------------------------------

function applySearch(q) {
  q = q.trim().toLowerCase();
  for (const section of document.querySelectorAll('main section')) {
    let any = false;
    for (const row of section.querySelectorAll('.row')) {
      const hit = !q || row.dataset.search.includes(q);
      row.hidden = !hit;
      any = any || hit;
    }
    const titleHit = q && section.querySelector('h2').textContent.toLowerCase().includes(q);
    if (titleHit) section.querySelectorAll('.row').forEach((r) => { r.hidden = false; });
    section.hidden = !!q && !any && !titleHit;
    section.querySelectorAll('.row-static, .actions').forEach((r) => { r.hidden = !!q && !titleHit; });
  }
}

function trackActiveSection() {
  const links = [...document.querySelectorAll('#nav a')];
  const obs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.classList.toggle('active', a.dataset.section === e.target.id));
    }
  }, { rootMargin: '-20% 0px -70% 0px' });
  document.querySelectorAll('main section').forEach((s) => obs.observe(s));
}

function localize() {
  document.querySelectorAll('[data-i18n]').forEach((n) => {
    const msg = chrome.i18n.getMessage(n.dataset.i18n);
    if (msg) n.textContent = msg;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((n) => {
    const msg = chrome.i18n.getMessage(n.dataset.i18nPlaceholder);
    if (msg) n.placeholder = msg;
  });
  const ui = chrome.i18n.getUILanguage?.() || '';
  if (/^(he|ar|fa)/.test(ui)) document.documentElement.dir = 'rtl';
  document.documentElement.lang = ui || 'en';
  if (/^he/.test(ui)) document.getElementById('site-link').href = 'https://solvaris-website.pages.dev/he/projects/steam-enhancer/';
}

document.getElementById('version').textContent = 'v' + chrome.runtime.getManifest().version;
localize();
render();
load();
trackActiveSection();
document.getElementById('search').addEventListener('input', (e) => applySearch(e.target.value));
