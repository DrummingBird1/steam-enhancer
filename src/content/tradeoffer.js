// Trade offer pages: what each side is worth as far as Steam's prices say, what changed since you looked, and a hold
// step before Steam's own confirm button. This never accepts, sends or declines an offer. The sums and comparisons
// are in src/lib/trade-summary.js.
(function () {
  'use strict';
  const SE = window.SteamEnhancer;
  const T = SE.tradeSummary;
  const HOLD_MS = 2000;

  // Starts at once, without waiting for common.js: that first loads the list of your games, and until then Steam's
  // button would be open and changes would go unseen.
  let settings = {};
  SE.safe('trade:init', init);

  async function init() {
    settings = await SE.storage.getAll();
    if (!settings.enableTradeOfferTools) return;
    guardButton();
    SE.safe('trade:summary', insertSummaryBox);
    SE.safe('trade:hold-days', showHoldDays);
    SE.safe('trade:links', insertPartnerLinks);
    SE.safe('trade:refresh', refresh);
    setInterval(() => SE.safe('trade:refresh', refresh), 1000);
    setInterval(() => SE.safe('trade:hold', guardButton), 250);
  }

  // The partner, from the page itself: an offer you received has no ?partner= in its address.
  let partnerId = null;
  async function partner() {
    if (partnerId) return partnerId;
    const fromPage = (await SE.pageCall('tradePartner'))?.result;
    const fromUrl = location.search.match(/partner=(\d+)/)?.[1];
    const fromLink = SE.$('.trade_partner_headline a[href*="/profiles/"], .trade_partner_header a[href*="/profiles/"]')?.href.match(/\/profiles\/(\d{17})/)?.[1];
    partnerId = [fromPage, fromUrl && SE.steamId64FromAccountId(fromUrl), fromLink].find((v) => /^7656\d{13}$/.test(String(v || ''))) || null;
    return partnerId;
  }

  async function insertPartnerLinks() {
    const id = await partner();
    const header = SE.$('.trade_partner_headline') || SE.$('.profile_header');
    if (!id || !header || SE.$('#se-steamrep')) return;
    const link = (href, text) => SE.el('a', { href, target: '_blank', rel: 'noopener', class: 'se-link' }, text);
    header.appendChild(SE.el('div', { id: 'se-steamrep', class: 'se-row' },
      link(`https://steamrep.com/profiles/${id}`, '🛡 ' + SE.t('checkSteamRep')), ' · ',
      link(`https://www.backpack.tf/profiles/${id}`, 'Backpack.tf'), ' · ',
      link(`https://steamid.uk/profile/${id}`, 'SteamID.uk')));
  }

  function insertSummaryBox() {
    if (SE.$('#se-trade-summary')) return;
    const anchor = SE.$('#trade_box') || SE.$('.trade_partner_headline') || document.body.firstElementChild;
    anchor?.parentElement?.insertBefore(SE.el('section', { id: 'se-trade-summary', class: 'se-panel', dir: SE.uiDir(), 'aria-label': SE.t('tradeSummary') },
      SE.el('div', { class: 'se-panel-h' }, SE.t('tradeSummary'), ' ', SE.tag('Beta', 'info')),
      SE.el('div', { id: 'se-trade-changes', role: 'alert' }),
      SE.el('div', { id: 'se-trade-hold', class: 'se-row', hidden: true }),
      SE.el('div', { class: 'se-panel-body', id: 'se-trade-body' }, SE.el('div', { class: 'se-row se-muted' }, SE.t('countingItems')))
    ), anchor);
  }

  // Trade hold: how long Steam would keep the items after you accept. Read from the page, never guessed.
  let holdDays = null;
  async function showHoldDays() {
    const r = await SE.pageCall('tradeHold');
    const h = r?.ok ? r.result : null;
    if (h && (h.mine != null || h.theirs != null)) { holdDays = h; lastView = null; } // the table shows it on the next look
    const box = SE.$('#se-trade-hold');
    if (!box || !h || (h.mine == null && h.theirs == null)) return;
    box.textContent = '';
    if (!h.mine && !h.theirs) box.append(SE.tag(SE.t('tradeNoHold'), 'good'));
    else {
      box.append(SE.tag(SE.t('tradeHoldTitle'), 'ignored'), ' ',
        h.mine ? SE.t('tradeHoldMine', h.mine) : '', h.mine && h.theirs ? ' · ' : '', h.theirs ? SE.t('tradeHoldTheirs', h.theirs) : '');
    }
    box.hidden = false;
  }

  // ---- what changed --------------------------------------------------------

  let seen = null;      // the offer you last looked at
  let lastSig = null, lastView = null, lastOffer = null;
  let steady = 0;       // looks in a row with the same items
  let busy = false;
  // A new offer is all your own doing, on both sides: nothing to announce.
  const composing = /^\/tradeoffer\/new/.test(location.pathname);
  // In a live trade only your side is yours to change; in a counter-offer both are.
  const yourSides = /^\/trade\//.test(location.pathname) ? ['your'] : ['your', 'their'];
  // When you last clicked or typed on the page itself. A change right after that is your own edit.
  let touched = 0;
  for (const type of ['pointerup', 'keyup']) {
    document.addEventListener(type, (e) => {
      if (e.isTrusted && !e.target.closest?.('.se-hold, #se-trade-summary, #trade_confirmbtn')) touched = Date.now();
    }, true);
  }

  async function refresh() {
    const r = await SE.pageCall('tradeItems');
    if (!r?.ok || !r.result) return;
    const offer = r.result, sig = T.signature(offer), both = [...offer.your, ...offer.their];
    lastOffer = offer;
    steady = sig === lastSig ? steady + 1 : 0;
    if (sig !== lastSig) {
      if (lastSig != null) lock();
      lastSig = sig;
      if (seen) showChanges(offer);
    }
    // What you first saw counts from when the page has finished filling in: the same items three looks in a row, and
    // none still loading (after 15 looks, whatever is there).
    if (!seen && both.length && (steady >= 15 || (steady >= 2 && !both.some((i) => i.loading)))) seen = offer;
    // Names and quantities can arrive after the items themselves.
    const view = sig + both.map((i) => i.market_hash_name || i.name).join('|');
    if (view !== lastView) { lastView = view; render(offer, sig); }
    if (!busy) { busy = true; try { await priceOffer(offer, sig); } finally { busy = false; } }
  }

  function showChanges(offer) {
    const box = SE.$('#se-trade-changes');
    if (!box) return;
    box.textContent = '';
    if (composing) { seen = offer; return; }
    // Your own edits are taken as seen, except a copy swapped for another: that is always worth a look.
    if (Date.now() - touched < 3000) {
      const swapped = new Set(T.changes(seen, offer).filter((c) => c.kind === 'swapped').map((c) => c.side));
      for (const side of yourSides) if (!swapped.has(side)) seen = { ...seen, [side]: offer[side] };
    }
    const list = T.changes(seen, offer);
    if (!list.length) return;
    const who = { your: SE.t('youOffer'), their: SE.t('theyOffer') };
    const text = { added: 'tradeAdded', removed: 'tradeRemoved', swapped: 'tradeSwapped', amount: 'tradeAmount' };
    box.append(SE.el('div', { class: 'se-trade-changed' },
      SE.el('strong', null, SE.t('tradeChanged')),
      SE.el('ul', null, ...list.map((c) => SE.el('li', null, `${who[c.side]}: ${SE.t(text[c.kind], c.name || SE.t('tradeUnmarketable'), c.from ?? '?', c.to ?? '?')}`))),
      SE.el('button', { class: 'se-btn', type: 'button', onclick: () => { seen = offer; box.textContent = ''; } }, SE.t('tradeSeen'))));
  }

  // ---- values --------------------------------------------------------------

  const prices = new Map(); // "appid:name" → minor units, or null when Steam has no price
  const retryAt = new Map();
  const priceKey = (i) => `${i.appid}:${i.market_hash_name}`;
  const priceOf = (i) => (i.marketable === false || !i.market_hash_name ? null : prices.get(priceKey(i)) ?? null);

  async function priceOffer(offer, sig) {
    const now = Date.now();
    const todo = new Map([...offer.your, ...offer.their]
      .filter((i) => i.marketable !== false && i.market_hash_name && !prices.has(priceKey(i)) && !(retryAt.get(priceKey(i)) > now))
      .map((i) => [priceKey(i), i]));
    for (const [k, i] of todo) {
      const p = await SE.api.marketPriceOverview(i.appid, i.market_hash_name, 'US', undefined, { priority: 'visible' });
      // No answer is not "worth nothing": leave it unknown and ask again later.
      if (p?.ok && p.data && typeof p.data === 'object') prices.set(k, SE.marketMath.cents(SE.parsePrice(p.data.median_price || p.data.lowest_price)) || null);
      else for (const x of p?.rateLimited ? todo.keys() : [k]) retryAt.set(x, p?.retryAt || Date.now() + 60_000);
      if (sig !== lastSig) return;
      await render(offer, sig);
      if (p?.rateLimited) return;
    }
  }

  async function render(offer, sig) {
    const body = SE.$('#se-trade-body');
    const { iso, known } = await SE.walletCurrency();
    const partnerNow = settings.showTradeHistory ? await partner() : null;
    const past = partnerNow ? await readHistory(partnerNow) : null;
    if (!body || sig !== lastSig) return;
    const yours = T.side(offer.your, priceOf), theirs = T.side(offer.their, priceOf);
    const b = T.balance(yours, theirs);
    const money = (m) => (known ? SE.formatMoney(m / 100, iso) : (m / 100).toFixed(2));
    body.textContent = '';
    // Both sides side by side: items, known value and the trade hold Steam set for each (read from the page).
    const hold = holdDays ? [holdDays.mine, holdDays.theirs].map((d) => (d == null ? '—' : d === 1 ? SE.t('tradeHoldOneDay') : d ? SE.t('tradeHoldDays', d) : SE.t('tradeHoldNone'))) : null;
    const items = (s) => `${s.units}${s.uncounted ? ' + ?' : ''}`;
    const notes = (s) => [s.unpriced ? SE.t('tradeNoPrice', s.unpriced) : '', s.untradable ? SE.t('tradeUntradable', s.untradable) : ''].filter(Boolean).join(' · ');
    const row = (label, a, c) => SE.el('tr', null, label ? SE.el('th', { scope: 'row' }, label) : SE.el('td'), SE.el('td', null, a), SE.el('td', null, c));
    body.append(SE.el('table', { class: 'se-trade-sides', id: 'se-trade-sides' },
      SE.el('caption', { class: 'se-sr-only' }, SE.t('tradeSummary')),
      SE.el('tr', null, SE.el('td'), SE.el('th', { scope: 'col' }, SE.t('youOffer')), SE.el('th', { scope: 'col' }, SE.t('theyOffer'))),
      row(SE.t('itemsWord'), items(yours), items(theirs)),
      row(SE.t('tradeKnownValue'), money(yours.known), money(theirs.known)),
      hold ? row(SE.t('tradeHoldTitle'), hold[0], hold[1]) : null,
      notes(yours) || notes(theirs) ? row('', notes(yours), notes(theirs)) : null));
    body.append(SE.el('div', { class: 'se-row' }, b.complete
      ? `${b.diff === 0 ? SE.t('tradeEven') : SE.t(b.diff > 0 ? 'tradeGiveMore' : 'tradeGetMore', money(Math.abs(b.diff)))}${b.pct ? ` (${b.pct}%)` : ''}`
      : SE.t('tradePartial')));
    if (b.pct >= 20 && b.diff > 0) body.append(SE.el('div', { class: 'se-row' }, SE.tag(SE.t('valueMismatch'), 'ignored'), ` ${SE.t('reviewCarefully')}`));
    const flagText = { giveOnly: 'tradeFlagGiveOnly', sameName: 'tradeFlagSameName', oneForMany: 'tradeFlagOneForMany' };
    for (const f of T.flags(offer, yours, theirs)) body.append(SE.el('div', { class: 'se-row se-desk-warn' }, `⚠ ${SE.t(flagText[f])}`));
    body.append(table(SE.t('youOffer'), yours.rows, money), table(SE.t('theyOffer'), theirs.rows, money));
    if (past?.length) body.append(SE.el('div', { class: 'se-row se-muted' }, SE.t('tradePriorCount', past.length)));
    if (partnerNow && b.complete && yours.count + theirs.count) SE.safe('trade:history', () => remember(partnerNow, sig, yours, theirs, iso));
  }

  function table(title, rows, money) {
    if (!rows.length) return SE.el('div', { class: 'se-row se-muted' }, SE.t('tradeNone', title));
    return SE.el('table', { class: 'se-trade-table' }, SE.el('caption', null, title),
      ...rows.map((r) => SE.el('tr', null,
        SE.el('td', { class: 'se-trade-name' }, `${r.amount == null ? '? × ' : r.amount > 1 ? `${r.amount} × ` : ''}${r.name || SE.t('tradeUnmarketable')}`),
        SE.el('td', { class: 'se-trade-value' }, r.value == null ? SE.t('deskUnknown') : money(r.value)))));
  }

  // ---- history (this browser only) ----------------------------------------
  // Offers looked at with the same partner. Not a reputation: it knows nothing about other trades. Entries from
  // before 2.0.0 have no currency; they stay stored and only count.
  const HISTORY_KEY = 'se_trade_history_v1';
  const HISTORY_MAX_PER_PARTNER = 20;
  const pageStart = Date.now();
  // Which offer this is. Opening one offer five times is still one offer; a new offer isn't one yet.
  const offerId = location.pathname.match(/^\/tradeoffer\/(\d+)/)?.[1] || (/^\/trade\//.test(location.pathname) ? `live-${pageStart}` : null);
  const readAll = () => new Promise((r) => chrome.storage.local.get([HISTORY_KEY], (d) => r(d[HISTORY_KEY] || {})));
  // Entries from before 2.0.0 don't say which offer they were, so they are kept but not counted.
  const readHistory = async (id) => ((await readAll())[id] || []).filter((e) => e.offer && e.offer !== offerId);
  let remembered = null;
  async function remember(id, sig, yours, theirs, currency) {
    if (remembered === sig || !offerId) return;
    remembered = sig;
    const all = await readAll();
    // One entry per offer, as it was last seen.
    const entry = { ts: Date.now(), offer: offerId, yourCount: yours.units, theirCount: theirs.units, yourVal: yours.known / 100, theirVal: theirs.known / 100, currency };
    all[id] = [...(all[id] || []).filter((e) => e.offer !== offerId), entry].slice(-HISTORY_MAX_PER_PARTNER);
    chrome.storage.local.set({ [HISTORY_KEY]: all });
  }

  // ---- hold before confirming ----------------------------------------------
  // Steam's button is inert until you hold ours for two seconds and let go (mouse, touch, Space or Enter). Then it is
  // yours to press. It opens only on release, so a key still held down can't repeat onto it: this code never presses it. Any change to the offer locks it again.
  let gate = null, optedOut = false;
  function guardButton() {
    const btn = SE.$('#trade_confirmbtn');
    if (!btn || optedOut || (gate && gate.btn === btn && (gate.open || gate.box.isConnected))) return;
    if (gate) { clearTimeout(gate.timer); gate.box.remove(); gate = null; }
    const hold = SE.el('button', { type: 'button', class: 'se-hold-overlay', title: SE.t('holdToConfirmTitle') }, SE.t('holdToConfirmTrade'));
    const state = SE.el('span', { class: 'se-muted', role: 'status', 'aria-live': 'polite' });
    const skip = SE.el('button', { type: 'button', class: 'se-btn se-hold-skip', onclick: () => { optedOut = true; unlock(); } }, SE.t('useNormalButton'));
    const box = SE.el('div', { class: 'se-hold' }, hold, ' ', skip, ' ', state);
    const g = gate = { btn, box, hold, state, open: false, timer: null, ready: false };
    const start = () => {
      if (g.timer || g.ready) return;
      hold.classList.add('se-holding');
      state.textContent = SE.t('holdKeep');
      g.timer = setTimeout(() => { g.timer = null; g.ready = true; state.textContent = SE.t('holdRelease'); }, HOLD_MS);
    };
    const stop = () => {
      clearTimeout(g.timer); g.timer = null; g.ready = false;
      hold.classList.remove('se-holding'); state.textContent = '';
    };
    hold.addEventListener('pointerdown', start);
    const release = () => {
      if (!g.ready || gate !== g) { stop(); return; }
      unlock();
      setTimeout(() => btn.focus?.(), 0); // after this key or click has run its course
    };
    for (const e of ['pointerleave', 'pointercancel', 'blur']) hold.addEventListener(e, stop);
    hold.addEventListener('pointerup', release);
    hold.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start(); } });
    hold.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(); } });
    btn.parentElement?.insertBefore(box, btn);
    btn.inert = true;
    btn.classList.add('se-hold-locked');
  }
  function unlock() {
    if (!gate) return;
    seen = seen || lastOffer; // unlocked means looked at, also before the page was steady
    gate.open = true;
    gate.btn.inert = false;
    gate.btn.classList.remove('se-hold-locked');
    gate.box.remove();
  }
  function lock() {
    if (!gate || optedOut) return;
    clearTimeout(gate.timer);
    gate.box.remove();
    gate = null;
    guardButton();
  }
})();
