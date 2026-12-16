// Trade offer pages: what each side is worth as far as Steam's prices say, what changed since you looked, and a hold
// step before Steam's own confirm button. This never accepts, sends or declines an offer. The sums and comparisons
// are in src/lib/trade-summary.js.
(function () {
  'use strict';
  const SE = window.SteamEnhancer;
  const T = SE.tradeSummary;
  const HOLD_MS = 2000;

  SE.onReady(() => init());

  async function init() {
    if (!SE.ctx?.settings.enableTradeOfferTools) return;
    SE.safe('trade:summary', insertSummaryBox);
    SE.safe('trade:links', insertPartnerLinks);
    if (SE.once('trade:refresh')) {
      setInterval(() => SE.safe('trade:refresh', refresh), 1000);
      setInterval(() => SE.safe('trade:hold', guardButton), 1000);
    }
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
      SE.el('div', { class: 'se-panel-body', id: 'se-trade-body' }, SE.el('div', { class: 'se-row se-muted' }, SE.t('countingItems')))
    ), anchor);
  }

  // ---- what changed --------------------------------------------------------

  let seen = null;      // the offer you last looked at
  let lastSig = null;
  let busy = false;
  // While you build an offer yourself, adding and removing is you. A swapped copy or a changed quantity isn't.
  const composing = /^\/tradeoffer\/new/.test(location.pathname);
  const worthSaying = (c) => !composing || c.side === 'their' || c.kind === 'swapped' || c.kind === 'amount';

  async function refresh() {
    const r = await SE.pageCall('tradeItems');
    if (!r?.ok || !r.result) return;
    const offer = r.result, sig = T.signature(offer);
    if (sig !== lastSig) {
      if (lastSig != null) lock();
      lastSig = sig;
      if (!seen) seen = offer;
      showChanges(offer);
      render(offer, sig);
    }
    if (!busy) { busy = true; try { await priceOffer(offer, sig); } finally { busy = false; } }
  }

  function showChanges(offer) {
    const box = SE.$('#se-trade-changes');
    if (!box) return;
    box.textContent = '';
    const list = T.changes(seen, offer).filter(worthSaying);
    if (!list.length) { if (composing) seen = offer; return; }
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
    const partnerNow = SE.ctx?.settings.showTradeHistory ? await partner() : null;
    const past = partnerNow ? await readHistory(partnerNow) : null;
    if (!body || sig !== lastSig) return;
    const yours = T.side(offer.your, priceOf), theirs = T.side(offer.their, priceOf);
    const b = T.balance(yours, theirs);
    const money = (m) => (known ? SE.formatMoney(m / 100, iso) : (m / 100).toFixed(2));
    const line = (label, s) => SE.el('div', { class: 'se-row' }, `${label}: ${s.units} ${SE.t('itemsWord')} · ${SE.t('tradeKnownValue')} ${money(s.known)}`,
      s.unpriced ? ` · ${SE.t('tradeNoPrice', s.unpriced)}` : '', s.untradable ? ` · ${SE.t('tradeUntradable', s.untradable)}` : '');
    body.textContent = '';
    body.append(line(SE.t('youOffer'), yours), line(SE.t('theyOffer'), theirs));
    body.append(SE.el('div', { class: 'se-row' }, b.complete
      ? `${SE.t('difference')}: ${b.diff > 0 ? '+' : ''}${money(b.diff)}${b.pct == null ? '' : ` (${b.pct}%)`}`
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
  const readAll = () => new Promise((r) => chrome.storage.local.get([HISTORY_KEY], (d) => r(d[HISTORY_KEY] || {})));
  const readHistory = async (id) => ((await readAll())[id] || []).filter((e) => e.ts < pageStart);
  let remembered = null;
  async function remember(id, sig, yours, theirs, currency) {
    if (remembered === sig) return;
    remembered = sig;
    const all = await readAll();
    // One entry per visit: the offer as it was last seen on this page.
    const entry = { ts: Date.now(), yourCount: yours.units, theirCount: theirs.units, yourVal: yours.known / 100, theirVal: theirs.known / 100, currency };
    all[id] = [...(all[id] || []).filter((e) => e.ts < pageStart), entry].slice(-HISTORY_MAX_PER_PARTNER);
    chrome.storage.local.set({ [HISTORY_KEY]: all });
  }

  // ---- hold before confirming ----------------------------------------------
  // Steam's button is inert until you hold ours for two seconds (mouse, touch, Space or Enter). Then it is yours to
  // press: this code never presses it. Any change to the offer locks it again.
  let gate = null, optedOut = false;
  function guardButton() {
    const btn = SE.$('#trade_confirmbtn');
    if (!btn || optedOut || (gate && gate.btn === btn && (gate.open || gate.box.isConnected))) return;
    if (gate) { gate.box.remove(); gate = null; }
    const hold = SE.el('button', { type: 'button', class: 'se-hold-overlay', title: SE.t('holdToConfirmTitle') }, SE.t('holdToConfirmTrade'));
    const state = SE.el('span', { class: 'se-muted', role: 'status', 'aria-live': 'polite' });
    const skip = SE.el('button', { type: 'button', class: 'se-btn se-hold-skip', onclick: () => { optedOut = true; unlock(); } }, SE.t('useNormalButton'));
    const box = SE.el('div', { class: 'se-hold' }, hold, ' ', skip, ' ', state);
    gate = { btn, box, hold, state, open: false, timer: null };
    const start = () => {
      if (gate.timer) return;
      hold.classList.add('se-holding');
      state.textContent = SE.t('holdKeep');
      gate.timer = setTimeout(() => { gate.timer = null; unlock(); btn.focus?.(); }, HOLD_MS);
    };
    const stop = () => {
      if (!gate?.timer) return;
      clearTimeout(gate.timer); gate.timer = null;
      hold.classList.remove('se-holding'); state.textContent = '';
    };
    hold.addEventListener('pointerdown', start);
    for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) hold.addEventListener(e, stop);
    hold.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start(); } });
    hold.addEventListener('keyup', stop);
    btn.parentElement?.insertBefore(box, btn);
    btn.inert = true;
    btn.classList.add('se-hold-locked');
  }
  function unlock() {
    if (!gate) return;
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
