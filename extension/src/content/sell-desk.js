// Sell desk: a price calculator for inventory items. For each item it shows the cheapest listing, the highest buy
// order, what the buyer would pay and exactly what you would receive after Steam's fees, with the quantity in plain
// sight. It can't list anything: you sell in Steam's own window. The sums are in src/lib/sell-calc.js.
(function () {
  'use strict';
  const SE = window.SteamEnhancer;
  const C = SE.sellCalc;
  const AUTO_PRICE = 5; // rows priced when the desk opens; the others when you reach them

  let opening = 0; // only the latest open() may show a desk
  let desk = null; // { wallet, rows, body, total, status, timer }

  const money = (minor) => (minor == null ? SE.t('deskUnknown') : SE.formatMoney(minor / 100, desk.wallet.iso));
  const plain = (minor) => (minor / 100).toFixed(2);

  async function open(items, { anchor, notice } = {}) {
    const mine = ++opening;
    const back = document.activeElement;
    const wallet = await SE.liveWallet();
    if (mine !== opening) return;
    close();
    const heading = SE.el('h2', { class: 'se-desk-h', tabindex: '-1' }, SE.t('deskTitle'));
    const status = SE.el('div', { class: 'se-desk-status se-muted', role: 'status', 'aria-live': 'polite' });
    const body = SE.el('div', { class: 'se-desk-rows' });
    const total = SE.el('div', { class: 'se-desk-total', role: 'status', 'aria-live': 'polite' });
    const panel = SE.el('section', { id: 'se-desk', class: 'se-panel', dir: SE.uiDir(), 'aria-label': SE.t('deskTitle') },
      SE.el('div', { class: 'se-desk-top' }, heading,
        SE.el('button', { class: 'se-btn', type: 'button', onclick: () => close(true) }, SE.t('deskClose'))),
      SE.el('p', { class: 'se-muted' }, SE.t('deskIntro')),
      notice ? SE.el('p', null, notice) : null, status, body, total);
    anchor.after(panel);
    desk = { panel, wallet, rows: [], body, total, status, back, queue: Promise.resolve(), asking: false };
    heading.focus();
    if (!wallet) { status.textContent = SE.t('deskNoWallet'); return; }
    desk.rows = items.map(makeRow);
    body.append(...desk.rows.map((r) => r.el));
    desk.rows.forEach(update);
    desk.timer = setInterval(() => desk?.rows.forEach(showAge), 5000);
    for (const r of desk.rows.slice(0, AUTO_PRICE)) price(r);
  }

  function close(returnFocus) {
    if (!desk) return;
    clearInterval(desk.timer);
    desk.panel.remove();
    if (returnFocus) desk.back?.focus?.();
    desk = null;
  }

  function makeRow(item) {
    const row = { item, quote: null, at: null, strategy: 'lowest', typed: null, state: 'idle' };
    const name = item.name || item.market_hash_name;
    const label = (key) => `${SE.t(key)}: ${name}`;
    row.rules = SE.walletRules.withPublisherFee(desk.wallet.rules, item.market_fee);
    row.amount = SE.el('input', { type: 'number', class: 'se-input se-desk-amount', min: '1', max: item.amount == null ? null : String(item.amount), step: '1', value: String(Math.min(item.want || 1, item.amount || 1)), 'aria-label': label('deskQuantity') });
    row.price = SE.el('input', { type: 'text', inputmode: 'decimal', class: 'se-input se-desk-price', autocomplete: 'off', 'aria-label': label('deskBuyerPrice') });
    row.choice = SE.el('select', { class: 'se-input', 'aria-label': label('deskStart') },
      ...[['lowest', 'deskMatch'], ['under', 'deskUnder'], ['buyer', 'deskTopBuyer'], ['manual', 'deskManual']].map(([v, k]) => SE.el('option', { value: v }, SE.t(k))));
    row.market = SE.el('div', { class: 'se-desk-market se-muted' });
    row.result = SE.el('div', { class: 'se-desk-result' });
    row.age = SE.el('span', { class: 'se-muted' });
    row.copy = SE.el('button', { class: 'se-btn', type: 'button', 'aria-label': label('deskCopy'), onclick: () => copy(row) }, SE.t('deskCopy'));
    row.refresh = SE.el('button', { class: 'se-btn', type: 'button', 'aria-label': label('deskRefresh'), onclick: () => price(row) }, SE.t('deskRefresh'));
    row.amount.addEventListener('input', () => update(row));
    row.price.addEventListener('input', () => { row.strategy = row.choice.value = 'manual'; row.typed = row.price.value; update(row); });
    row.choice.addEventListener('change', () => { row.strategy = row.choice.value; if (row.strategy === 'manual') row.typed = row.price.value; update(row); });
    const icon = /^[\w-]{20,600}$/.test(item.icon || '')
      ? SE.el('img', { class: 'se-desk-img', src: `https://community.akamai.steamstatic.com/economy/image/${item.icon}/62fx62f`, alt: '', loading: 'lazy' })
      : SE.el('span', { class: 'se-desk-img', 'aria-hidden': 'true' });
    row.el = SE.el('div', { class: 'se-desk-row', role: 'group', 'aria-label': name },
      icon,
      SE.el('div', { class: 'se-desk-name' }, SE.el('strong', null, name),
        SE.el('div', { class: 'se-muted' }, SE.t('deskCopyId', item.id), ' · ', item.amount == null ? SE.t('deskHaveUnknown') : SE.t('deskHave', item.amount)), row.market),
      SE.el('div', { class: 'se-desk-fields' },
        SE.el('label', null, SE.t('deskQuantity'), row.amount),
        SE.el('label', null, SE.t('deskStart'), row.choice),
        SE.el('label', null, SE.t('deskBuyerPrice'), row.price)),
      row.result,
      SE.el('div', { class: 'se-desk-actions' }, row.refresh, row.copy,
        SE.el('a', { class: 'se-link', target: '_blank', rel: 'noopener', href: `https://steamcommunity.com/market/listings/${item.appid}/${encodeURIComponent(item.market_hash_name)}` }, SE.t('viewOnMarket')), row.age));
    row.el.addEventListener('focusin', () => { if (row.state === 'idle') price(row); });
    return row;
  }

  // One row's prices, straight from Steam (no cache). Rows wait for each other, and everything stops when Steam says
  // it has had enough.
  function price(row) {
    const mine = desk;
    if (!mine || row.state === 'waiting') return;
    row.state = 'waiting';
    update(row);
    mine.queue = mine.queue.then(async () => {
      if (desk !== mine || row.state !== 'waiting') return;
      const { appid, market_hash_name: hash } = row.item, opt = { fresh: true, priority: 'click' };
      const o = await SE.api.marketPriceOverview(appid, hash, 'US', mine.wallet.id, opt);
      const b = o?.rateLimited ? null : await SE.api.orderBook(appid, hash, opt);
      if (desk !== mine) return;
      if (o?.rateLimited || b?.rateLimited) {
        for (const r of mine.rows) if (r.state === 'waiting') { fail(r); update(r); }
        const at = new Date(o?.retryAt || b?.retryAt || Date.now() + 60_000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        mine.status.textContent = SE.t('steamBusy', at);
        return;
      }
      mine.status.textContent = '';
      const answered = (o?.ok && o.data && typeof o.data === 'object') || (b?.ok && b.data && typeof b.data === 'object');
      row.quote = answered ? C.quote(o?.ok ? o.data : null, b?.ok ? b.data : null, mine.wallet.id) : null;
      row.at = answered ? Date.now() : null;
      row.state = answered ? 'done' : 'failed';
      update(row);
    }).catch((e) => { SE.warn('sell desk price failed', e); fail(row); if (desk === mine) update(row); });
  }

  // No answer: the earlier price goes too, or it would sit next to "Steam gave no price".
  function fail(row) { row.state = 'failed'; row.quote = null; row.at = null; }

  function update(row) {
    if (!desk) return;
    const q = row.quote;
    let buyer;
    if (row.strategy === 'manual') buyer = C.parseTyped(row.typed);
    else {
      buyer = C.suggest(row.strategy, q, row.rules);
      row.price.value = buyer == null ? '' : plain(buyer);
    }
    const amount = /^\d+$/.test(row.amount.value) ? Number(row.amount.value) : null;
    row.line = C.line({ buyer, amount, have: row.item.amount ?? 1, median: q?.median }, row.rules);
    row.market.textContent = row.state === 'waiting' ? SE.t('deskAsking')
      : row.state === 'failed' ? SE.t('deskFailed')
      : !q ? '' : `${SE.t('deskLowest')} ${money(q.lowest)} · ${SE.t('deskHighestBuy')} ${money(q.highestBuy)} · ${SE.t('deskUsual')} ${money(q.median)}`;
    const l = row.line, out = row.result;
    out.textContent = '';
    if (l.problem) {
      const waiting = l.problem === 'noPrice' && (row.state === 'waiting' || row.state === 'idle');
      const key = { noPrice: 'deskNoPrice', badQuantity: 'deskBadQuantity', tooLow: 'deskTooLow', walletUnknown: 'deskNoWallet' }[l.problem];
      out.append(SE.el('span', { class: 'se-muted' }, waiting ? '…' : SE.t(key, row.item.amount ?? 1)));
    } else {
      out.append(SE.el('div', null, `${SE.t('deskBuyerPays')} ${money(l.buyer)}`),
        SE.el('div', { class: 'se-muted' }, `${SE.t('deskFee')} ${money(l.buyer - l.receive)}`),
        SE.el('div', { class: 'se-desk-get' }, `${SE.t('deskYouGet')} ${money(l.total)}`,
          amount > 1 ? SE.el('span', { class: 'se-muted' }, ` (${amount} × ${money(l.receive)})`) : null));
      if (row.strategy === 'manual' && buyer !== l.buyer) out.append(SE.el('div', { class: 'se-muted' }, SE.t('deskRounded', money(buyer), money(l.buyer))));
      if (l.risk.level === 'low' || l.risk.level === 'veryLow') out.append(SE.el('div', { class: 'se-desk-warn' }, `⚠ ${SE.t('deskBelowUsual', l.risk.belowPct)}`));
      if (l.risk.level === 'unknown') out.append(SE.el('div', { class: 'se-desk-warn' }, `⚠ ${SE.t('deskNoUsual')}`));
    }
    row.copy.disabled = !!l.problem;
    showAge(row);
    const t = C.totals(desk.rows.map((r) => r.line || { total: null }));
    desk.total.textContent = t.priced === 0 ? SE.t('deskTotalNone')
      : SE.t(t.missing ? 'deskTotalPartial' : 'deskTotal', money(t.total), t.priced, desk.rows.length);
  }

  function showAge(row) {
    if (!row.at) { row.age.textContent = ''; return; }
    const age = Date.now() - row.at;
    row.age.textContent = age > C.QUOTE_MS ? `⚠ ${SE.t('deskOld')}` : SE.t('deskFresh');
  }

  async function copy(row) {
    if (row.line?.problem) return;
    try { await navigator.clipboard.writeText(plain(row.line.buyer)); desk.status.textContent = SE.t('deskCopied', plain(row.line.buyer)); }
    catch { desk.status.textContent = SE.t('deskCopyFailed'); }
  }

  SE.sellDesk = { open, close };
})();
