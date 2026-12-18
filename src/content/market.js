(function () {
  'use strict';
  const SE = window.SteamEnhancer;

  SE.onReady(() => init());

  async function init() {
    if (!SE.ctx?.settings.enableMarketTools) return;
    SE.safe('mkt:decorate', decorateListings);
    const home = /^\/market\/?$/.test(location.pathname);
    const ledgerOn = () => home && SE.ctx.settings.showMarketLedger !== false;
    if (ledgerOn()) SE.safe('mkt:ledger', captureHistory);
    if (SE.once('mkt:observer')) {
      new MutationObserver(SE.throttle(() => {
        SE.safe('mkt:decorate', decorateListings);
        if (ledgerOn()) SE.safe('mkt:ledger', captureHistory);
      }, 200)).observe(document.body, { childList: true, subtree: true });
    }
    if (/\/market\/listings\//.test(location.pathname)) SE.safe('mkt:itemTools', insertItemTools);
    if (/^\/market\/?$/.test(location.pathname)) SE.safe('mkt:myListings', insertMyListingsTools);
    SE.safe('mkt:fx', insertCurrencyConverter);
  }

  // Fees come from the wallet on this page; without it (Market Beta) no net amount is shown.
  let walletAsked = null;
  const pageWallet = () => (walletAsked = walletAsked || SE.liveWallet());

  async function decorateListings() {
    const wallet = await pageWallet();
    if (!wallet) return;
    for (const it of SE.$$('.market_listing_row_link, .market_recent_listing_row, .market_listing_row')) {
      // Your buy orders read "5 @ $1.00": no sale there, so no net amount. History rows are what happened, not offers.
      if (it.dataset.seDone || it.id.startsWith('mybuyorder_') || it.id.startsWith('history_row_')) continue;
      it.dataset.seDone = '1';
      const priceEl = it.querySelector('.market_listing_price_with_fee, .market_listing_their_price, .market_listing_price');
      // Search results nest a .market_listing_row inside a .market_listing_row_link,
      // so the same price cell is reached twice.
      if (!priceEl || priceEl.querySelector('.se-market-net')) continue;
      const price = SE.parsePrice(priceEl.textContent);
      if (price == null) continue;
      const net = wallet.rules.sellerReceives(Math.round(price * 100));
      if (!net) continue;
      priceEl.appendChild(SE.el('div', { class: 'se-market-net' }, `${SE.t('netWord')} ≈ ${(net / 100).toFixed(2)}`));
    }
  }

  // ---- Market ledger (market home page) ------------------------------------
  // Steam fills "My market history" when you open that tab. Each row you have seen there is kept in this browser
  // (nothing is asked for), and summed per item and per month in the wallet currency. Selling rows show what the
  // buyer paid; what you got is worked out with this wallet's fee rules.
  const LEDGER_KEY = 'se_ledger_v1';
  const historyRows = () => SE.$$('.market_listing_row[id^="history_row_"]');
  let ledgerBusy = false;
  async function captureHistory() {
    const all = historyRows();
    const rows = all.filter((r) => !r.dataset.seLedger);
    // Nothing to do away from the history tab (no rows and no place for the ledger).
    if (!rows.length && (SE.$('#se-ledger') || !(all.length || SE.$('#tabContentsMyMarketHistory')))) return;
    if (ledgerBusy) return;
    ledgerBusy = true;
    try {
      const wallet = await SE.walletCurrency();
      // Dated together, in the page's order (newest first): a year passes each time the date goes up again.
      const dateText = (r) => r.querySelector('.market_listing_listed_date')?.textContent;
      const monthOf = new Map(SE.ledger.months(all.map(dateText)).map((m, i) => [all[i], m]));
      const fresh = [];
      for (const row of rows) {
        const kind = SE.ledger.kind(row.querySelector('.market_listing_gainorloss')?.textContent);
        const priceEl = row.querySelector('.market_listing_price')?.cloneNode(true);
        for (const n of priceEl ? [...priceEl.querySelectorAll('[class^="se-"]')] : []) n.parentNode.removeChild(n);
        const price = SE.parsePrice(priceEl?.textContent);
        const name = row.querySelector('.market_listing_item_name')?.textContent.trim();
        if (!wallet.known) break; // try again on the next change, once the wallet is known
        row.dataset.seLedger = '1';
        // A row in another currency (an older wallet) is left out rather than summed as this one.
        if (!kind || price == null || !name || !SE.ledger.sameCurrency(priceEl?.textContent, wallet.iso)) continue;
        fresh.push({ id: row.id, kind, cents: Math.round(price * 100), name: name.slice(0, 200),
          game: (row.querySelector('.market_listing_game_name')?.textContent.trim() || '').slice(0, 120),
          month: monthOf.get(row) ?? SE.ledger.month(dateText(row)), currency: wallet.iso, seen: Date.now() });
      }
      const stored = (await chrome.storage.local.get([LEDGER_KEY]))[LEDGER_KEY] || [];
      const merged = fresh.length ? SE.ledger.merge(stored, fresh) : stored;
      if (fresh.length) await chrome.storage.local.set({ [LEDGER_KEY]: merged });
      if (merged.length || historyRows().length) await renderLedger(merged, wallet);
    } finally { ledgerBusy = false; }
  }

  async function renderLedger(rows, wallet) {
    const live = await pageWallet();
    const receives = live && live.iso === wallet.iso ? (c) => live.rules.sellerReceives(c) || null : () => null;
    const mine = rows.filter((r) => r.currency === wallet.iso);
    const s = SE.ledger.summarize(rows, wallet.iso, receives);
    const m = (c) => SE.formatMoney(c / 100, wallet.iso);
    let box = SE.$('#se-ledger');
    if (!box) {
      const anchor = SE.$('#tabContentsMyMarketHistory') || historyRows()[0]?.parentElement;
      if (!anchor) return;
      box = SE.el('section', { id: 'se-ledger', class: 'se-panel se-ledger', dir: SE.uiDir(), 'aria-labelledby': 'se-ledger-h' });
      anchor.prepend(box);
    }
    const open = box.querySelector('details')?.open || false;
    box.textContent = '';
    const total = s.total;
    const sign = (c) => (c > 0 ? '+' : c < 0 ? '−' : '') + m(Math.abs(c));
    const table = (head, list, label) => SE.el('table', { class: 'se-ledger-table' },
      SE.el('thead', null, SE.el('tr', null, ...[head, 'ledgerBought', 'ledgerSold', 'ledgerFees', 'ledgerNet'].map((k) => SE.el('th', { scope: 'col' }, SE.t(k))))),
      SE.el('tbody', null, ...list.slice(0, 200).map((r) => SE.el('tr', null,
        SE.el('th', { scope: 'row' }, label(r)),
        SE.el('td', null, r.boughtCount ? `${m(r.bought)} (${r.boughtCount})` : '—'),
        SE.el('td', null, r.soldCount ? `${m(r.sold)} (${r.soldCount})` : '—'),
        SE.el('td', null, r.soldCount && s.feesKnown ? m(r.fees) : '—'),
        SE.el('td', { class: r.net > 0 ? 'se-good' : r.net < 0 ? 'se-bad' : '' }, s.feesKnown ? sign(r.net) : '—')))));
    box.append(
      SE.el('div', { class: 'se-panel-h', id: 'se-ledger-h' }, SE.t('ledgerTitle')),
      SE.el('p', { class: 'se-ledger-sum' }, SE.t('ledgerSummary', mine.length, m(total.bought), m(total.sold),
        s.feesKnown ? m(total.fees) : SE.t('deskUnknown'), s.feesKnown ? sign(total.net) : SE.t('deskUnknown'))),
      SE.el('p', { class: 'se-muted' }, SE.t('ledgerHint')),
      s.otherCurrencies.length ? SE.el('p', { class: 'se-desk-warn' }, SE.t('ledgerOtherCurrency', s.otherCurrencies.join(', '))) : null,
      SE.el('div', { class: 'se-toolbar' },
        SE.el('button', { class: 'se-btn', onclick: () => download('steam-market-ledger.csv', SE.ledger.toCsv(mine, receives)) }, SE.t('exportCsv')),
        SE.el('button', { class: 'se-btn se-btn-quiet', onclick: forgetLedger }, SE.t('ledgerForget'))),
      SE.el('details', { open }, SE.el('summary', null, SE.t('ledgerDetails')),
        SE.el('h3', null, SE.t('ledgerByMonth')), table('ledgerMonth', s.months, (r) => r.key || SE.t('deskUnknown')),
        SE.el('h3', null, SE.t('ledgerByItem')), table('ledgerItem', s.items, (r) => r.name)));
  }

  async function forgetLedger() {
    if (!window.confirm(SE.t('ledgerForgetConfirm'))) return;
    await chrome.storage.local.remove(LEDGER_KEY);
    for (const r of historyRows()) delete r.dataset.seLedger;
    const box = SE.$('#se-ledger');
    if (box) box.parentNode.removeChild(box);
  }

  function download(name, content) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv' }));
    const a = SE.el('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---- My listings (market home page) -------------------------------------
  // Checks each of your active sell listings against the cheapest listing of
  // the same item, tags it LOWEST or UNDERCUT, and puts a remove button on
  // each row: one press, one listing, with its name and price in the question. Rows are Steam's own "My listings" table
  // (#tabContentsMyListings .market_listing_row[id^="mylisting_"]).
  const myListingRows = () => SE.$$('#tabContentsMyListings .market_listing_row[id^="mylisting_"]');

  function insertMyListingsTools() {
    const anchor = SE.$('#tabContentsMyListings');
    if (!anchor || SE.$('#se-mylistings') || !myListingRows().length) return;
    const out = SE.el('span', { class: 'se-muted' });
    const bar = SE.el('div', { id: 'se-mylistings', class: 'se-toolbar' },
      SE.el('span', { class: 'se-label' }, SE.t('myListingsTitle')),
      SE.el('button', { class: 'se-btn', onclick: checkListings }, SE.t('checkListingsBtn')),
      out);
    anchor.prepend(bar);
    summarize(out);
  }

  function rowInfo(row) {
    const link = row.querySelector('.market_listing_item_name_link, a[href*="/market/listings/"]');
    const item = SE.marketMath.listingFromUrl(link?.href);
    const price = SE.marketMath.parseMyListingPrice(row.querySelector('.market_listing_price')?.textContent);
    return { listingid: row.id.replace('mylisting_', ''), item, ...price };
  }

  function rowRemoveButton(row) {
    if (row.querySelector('.se-ml-remove')) return;
    const { item } = rowInfo(row);
    row.prepend(SE.el('button', { class: 'se-btn se-btn-danger se-ml-remove', type: 'button', 'aria-label': `${SE.t('removeOneBtn')}: ${item?.name || ''}`, onclick: (e) => removeOne(row, e) }, SE.t('removeOneBtn')));
  }

  async function summarize(out) {
    const rows = myListingRows();
    const wallet = await SE.walletCurrency();
    // Only what is on this page of the list, and a price that can't be read is said, not counted as zero.
    const known = rows.map((row) => rowInfo(row).receiveCents).filter((c) => c > 0);
    const unread = rows.length - known.length;
    out.textContent = SE.t('myListingsSummary', rows.length, known.length ? SE.formatMoney(known.reduce((a, c) => a + c, 0) / 100, wallet.iso) : SE.t('deskUnknown'))
      + (unread ? ` · ${SE.t('tradeNoPrice', unread)}` : '');
  }

  async function checkListings() {
    const out = SE.$('#se-mylistings .se-muted');
    const wallet = await SE.walletCurrency();
    const all = myListingRows();
    const rows = all.slice(0, 100);
    let undercut = 0, checked = 0;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      rowRemoveButton(row);
      out.textContent = SE.t('checkingListings', i + 1, rows.length);
      const info = rowInfo(row);
      if (!info.item) continue;
      const p = await SE.api.marketPriceOverview(info.item.appid, info.item.name, 'US', wallet.id, { priority: 'click', fresh: true });
      if (p?.rateLimited) {
        out.textContent = SE.t('steamBusy', new Date(p.retryAt || Date.now() + 60_000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        return;
      }
      const lowest = SE.marketMath.cents(SE.parsePrice(p?.data?.lowest_price));
      const st = SE.marketMath.listingStatus(info.buyerCents, lowest);
      row.dataset.seStatus = st.status;
      row.querySelector('.se-ml-tag')?.remove();
      const tag = st.status === 'lowest' ? SE.tag(SE.t('listingLowest'), 'good')
        : st.status === 'undercut' ? SE.tag(SE.t('listingUndercut', SE.formatMoney(st.byCents / 100, wallet.iso)), 'ignored')
        : null;
      if (tag) {
        tag.classList.add('se-ml-tag');
        row.querySelector('.market_listing_price')?.appendChild(tag);
      }
      if (st.status === 'undercut') undercut++;
      if (st.status !== 'unknown') checked++;
    }
    out.textContent = SE.t('listingsChecked', checked, undercut, all.length);
  }

  let removing = false;
  async function removeOne(row, ev) {
    if (!ev.isTrusted || removing) return;
    const out = SE.$('#se-mylistings .se-muted');
    const { listingid, item, buyerCents } = rowInfo(row);
    if (!item || !buyerCents) { out.textContent = SE.t('removeNoPrice'); return; }
    const price = SE.formatMoney(buyerCents / 100, (await SE.walletCurrency()).iso);
    if (removing) return;
    if (!window.confirm(SE.t('confirmRemoveOne', item?.name || listingid, price))) return;
    removing = true;
    try {
      const r = await SE.pageCall('removeListing', { listingid });
      if (r?.ok && r.result?.ok) { row.style.opacity = '0.35'; row.querySelector('.se-ml-remove')?.remove(); out.textContent = SE.t('removedOne', item?.name || listingid); }
      else out.textContent = SE.t('removeUnclear', item?.name || listingid);
    } finally { removing = false; }
  }

  async function insertItemTools() {
    if (SE.$('#se-mkt-tools')) return;
    const anchor = SE.$('#largeiteminfo_item_descriptors') || SE.$('#market_buyorder_info') || SE.$('.market_listing_largeimage');
    if (!anchor) { insertBetaItemTools(); return; }
    const showBuyOrder = SE.ctx?.settings.showBuyOrderHelper;
    const box = SE.el('div', { id: 'se-mkt-tools', class: 'se-panel' },
      SE.el('div', { class: 'se-panel-h' }, SE.t('marketQuickTools')),
      SE.el('div', { class: 'se-panel-body' },
        SE.el('div', { class: 'se-row' },
          SE.el('button', { class: 'se-btn', onclick: undercut }, SE.t('undercutBtn')),
          ' ',
          SE.el('button', { class: 'se-btn', onclick: copyHash }, SE.t('copyHashBtn')),
          ' ',
          SE.el('button', { class: 'se-btn', onclick: openSCMHistory }, SE.t('openSteamDbBtn')),
          ' ',
          SE.el('button', { class: 'se-btn', onclick: salesSummary }, SE.t('salesSummaryBtn')),
          showBuyOrder ? ' ' : null,
          showBuyOrder ? SE.el('button', { class: 'se-btn', onclick: buyOrderHelper }, SE.t('buyOrderHelperBtn')) : null,
          ' ',
          SE.el('button', { class: 'se-btn', onclick: showPriceHistoryChart }, SE.t('priceHistoryChart'))
        ),
        SE.el('div', { id: 'se-mkt-out', class: 'se-row se-muted', role: 'status', 'aria-live': 'polite' }, '')
      )
    );
    anchor.parentElement?.insertBefore(box, anchor);
  }

  // Steam's "Market Beta" item page is a React app: none of the classic
  // markup, and no order-book id (Market_LoadOrderSpread) in the page. The
  // tools that only need the item's URL still work, so they go in a small
  // floating panel outside the React tree (never inside it); undercut and the
  // buy-order helper need the classic page.
  function insertBetaItemTools(tries = 0) {
    if (SE.$('#se-mkt-tools')) return;
    if (SE.ctx?.settings.showFloatingTools === false) return;
    if (!document.querySelector('[data-react-nav-root]')) {
      if (tries < 10) setTimeout(() => insertBetaItemTools(tries + 1), 1000);
      else SE.health.miss('marketItem', 'healthFeatureMarketItem');
      return;
    }
    const btn = (label, fn) => SE.el('button', { class: 'se-btn', onclick: fn }, label);
    document.body.appendChild(SE.el('div', { id: 'se-mkt-tools', class: 'se-panel se-market-float', dir: 'auto', role: 'region', 'aria-label': SE.t('marketQuickTools') },
      SE.el('div', { class: 'se-panel-h' }, SE.t('marketQuickTools')),
      SE.el('div', { class: 'se-panel-body' },
        SE.el('div', { class: 'se-row' },
          btn(SE.t('undercutBtn'), undercut), ' ',
          btn(SE.t('buyOrderHelperBtn'), buyOrderHelper), ' ',
          btn(SE.t('priceHistoryChart'), showPriceHistoryChart), ' ',
          btn(SE.t('salesSummaryBtn'), salesSummary), ' ',
          btn(SE.t('copyHashBtn'), copyHash), ' ',
          btn(SE.t('openSteamDbBtn'), openSCMHistory)),
        SE.el('div', { id: 'se-mkt-out', class: 'se-row se-muted', role: 'status', 'aria-live': 'polite' }, '')
      )));
  }

  // The item's app and market name. Today's item page puts a short code in the address instead of the name, so
  // the page's own data says which item a code stands for. The data describes the item the page was loaded with:
  // after the app moves to another code without a reload, the name is unknown (no tool answers for the wrong item).
  let pageItem;
  function listingNameFromUrl() {
    if (pageItem === undefined) pageItem = SE.marketMath.itemFromPageData(document.getElementById('valve-ssr-data')?.textContent || '');
    const parts = location.pathname.split('/').filter(Boolean);
    const appid = parts[parts.indexOf('listings') + 1];
    let name = '';
    try { name = decodeURIComponent(parts[parts.indexOf('listings') + 2] || ''); } catch { /* a stray % */ }
    if (pageItem && appid === pageItem.appid && name === pageItem.code) return { appid, name: pageItem.name };
    // Skins with several wears keep their name in the address (and the page data names no one item); only
    // single-item pages get a code (G18F91F3004). A code the page data doesn't explain names no known item.
    if (/^G[0-9A-F]{6,}$/.test(name)) return { appid, name: '' };
    return { appid, name };
  }

  async function showPriceHistoryChart() {
    const out = SE.$('#se-mkt-out');
    const { appid, name } = listingNameFromUrl();
    if (!appid || !name) return;
    out.textContent = '…';
    const r = await SE.api.marketPriceHistory(appid, name);
    const points = r?.ok ? SE.marketMath.historyPoints(r.data) : [];
    if (points.length < 2) { out.textContent = SE.t('needsLoginForChart'); return; }
    // Sample down to ~300 points so the SVG path stays cheap on items with years of history.
    const step = Math.max(1, Math.floor(points.length / 300));
    const sampled = points.filter((_, i) => i % step === 0 || i === points.length - 1);
    // Sale medians per hour/day, not a price that holds — so a plain line, not steps.
    const wallet = await SE.walletCurrency();
    out.innerHTML = '';
    out.appendChild(SE.el('div', { class: 'se-label' }, SE.t('priceHistoryChart') + ':'));
    out.appendChild(SE.priceChart(sampled, { currency: wallet.iso, step: false, w: 420, h: 150 }));
  }

  // The order book for the item whose page this is, or null. The Market Beta
  // page has no classic markup to read prices from, so this is its source.
  // These tools only show numbers (nothing is listed from here), so the
  // book's own currency is displayed as it is; instant sell, which does move
  // money, checks it against the wallet (inventory.js).
  async function pageOrderBook() {
    const { appid, name } = listingNameFromUrl();
    if (!appid || !name) return null;
    const r = await SE.api.orderBook(appid, name);
    return r?.ok && r.data ? r.data : null;
  }

  async function undercut() {
    const out = SE.$('#se-mkt-out');
    out.textContent = SE.t('mktFetching');
    const wallet = await pageWallet();
    // The order book first. On the page itself only the results list counts: your own listings and buy orders for
    // this item stand above it.
    const book = await pageOrderBook();
    let p = book?.lowestSell && (!wallet || SE.currency.isoForSteamId(book.currency) === wallet.iso) ? book.lowestSell / 100 : null;
    if (p == null) p = SE.parsePrice(SE.$('#searchResultsRows .market_listing_price_with_fee')?.textContent || '');
    if (p == null) { out.textContent = SE.t('mktNoListing'); return; }
    out.innerHTML = '';
    out.appendChild(SE.el('div', null, SE.t('mktLowestListing', p.toFixed(2))));
    if (!wallet) { out.appendChild(SE.el('div', { class: 'se-muted' }, SE.t('mktNoFees'))); return; }
    for (const steps of [1, 2, 5]) {
      const receive = wallet.rules.sellerReceives(Math.round(p * 100) - steps * wallet.rules.step);
      if (!receive) continue;
      const buyer = wallet.rules.buyerPays(receive);
      out.appendChild(SE.el('div', null, SE.t('mktUndercutRow', ((Math.round(p * 100) - buyer) / 100).toFixed(2), (buyer / 100).toFixed(2), (receive / 100).toFixed(2))));
    }
  }
  function copyHash() {
    const { name } = listingNameFromUrl();
    if (!name) return;
    navigator.clipboard.writeText(name).then(() => { SE.$('#se-mkt-out').textContent = SE.t('mktCopied', name); });
  }
  function openSCMHistory() {
    const { appid, name } = listingNameFromUrl();
    if (!appid || !name) return;
    window.open(`https://steamdb.info/app/${appid}/?market=${encodeURIComponent(name)}`, '_blank');
  }

  async function salesSummary() {
    const { appid, name } = listingNameFromUrl();
    if (!appid || !name) return;
    const out = SE.$('#se-mkt-out');
    out.textContent = SE.t('mktFetching');
    const r = await SE.api.marketPriceOverview(appid, name);
    if (!r?.ok || !r.data?.success) { out.textContent = SE.t('mktFetchFailed'); return; }
    const d = r.data;
    out.innerHTML = '';
    out.appendChild(SE.el('div', null, SE.t('mktLowestListed', d.lowest_price || '—')));
    out.appendChild(SE.el('div', null, SE.t('mktMedian24', d.median_price || '—')));
    out.appendChild(SE.el('div', null, SE.t('mktVolume24', d.volume || '0')));
  }

  // Valve's own market page calls Market_LoadOrderSpread(item_nameid) from an
  // inline <script>. We reuse that same id against the public itemordershistogram
  // endpoint to read the current order book depth.
  function findItemNameId() {
    for (const s of document.scripts) {
      const m = s.textContent && s.textContent.match(/Market_LoadOrderSpread\(\s*(\d+)\s*\)/);
      if (m) return m[1];
    }
    return null;
  }

  // Order-book numbers as { highestBuy, lowestSell, buyCount, sellCount } in
  // currency units: from the order book by name first (Market Beta has no
  // order-book id), else the classic page's id-based histogram.
  async function readOrderBook() {
    const book = await pageOrderBook();
    if (book) {
      return {
        highestBuy: book.highestBuy != null ? book.highestBuy / 100 : null,
        lowestSell: book.lowestSell != null ? book.lowestSell / 100 : null,
        buyCount: book.buyCount, sellCount: book.sellCount,
        iso: SE.currency.isoForSteamId(book.currency)
      };
    }
    const itemNameId = findItemNameId();
    if (!itemNameId) return null;
    const r = await SE.api.itemOrdersHistogram(itemNameId);
    if (!r?.ok || !r.data?.success) return null;
    const d = r.data;
    return {
      highestBuy: d.highest_buy_order != null ? Number(d.highest_buy_order) / 100 : null,
      lowestSell: d.lowest_sell_order != null ? Number(d.lowest_sell_order) / 100 : null,
      buyCount: d.buy_order_count || 0, sellCount: d.sell_order_count || 0
    };
  }

  async function buyOrderHelper() {
    const out = SE.$('#se-mkt-out');
    out.textContent = SE.t('mktFetchingOrderBook');
    const book = await readOrderBook();
    if (!book) { out.textContent = SE.t('mktOrderBookFailed'); return; }
    const { highestBuy, lowestSell } = book;
    const show = (v) => (v == null ? '—' : book.iso ? SE.formatMoney(v, book.iso) : v.toFixed(2));
    out.innerHTML = '';
    out.appendChild(SE.el('div', null, SE.t('mktHighestBuy', show(highestBuy), book.buyCount || 0)));
    out.appendChild(SE.el('div', null, SE.t('mktLowestSell', show(lowestSell), book.sellCount || 0)));
    // The next price up depends on the wallet's price step: without it, or in another currency, no suggestion.
    const wallet = highestBuy != null ? await pageWallet() : null;
    if (wallet && book.iso === wallet.iso) {
      const suggested = highestBuy + wallet.rules.step / 100;
      out.appendChild(SE.el('div', null,
        SE.tag(SE.t('mktSuggestedBuy', SE.formatMoney(suggested, wallet.iso)), 'info'),
        SE.t('mktSuggestedBuyWhy')
      ));
    }
    if (highestBuy != null && lowestSell != null) {
      const spread = lowestSell - highestBuy;
      out.appendChild(SE.el('div', { class: 'se-muted' }, SE.t('mktSpread', spread.toFixed(2))));
    }
  }

  async function insertCurrencyConverter() {
    const target = SE.$('.market_search_sidebar') || SE.$('#searchResultsTable') || SE.$('#mainContents');
    if (!target || SE.$('#se-fx')) return;
    const box = SE.el('div', { id: 'se-fx', class: 'se-panel' },
      SE.el('div', { class: 'se-panel-h' }, SE.t('currencyConverter')),
      SE.el('div', { class: 'se-panel-body' },
        SE.el('div', { class: 'se-row' },
          SE.el('input', { type: 'number', step: '0.01', value: '1', id: 'se-fx-amt', class: 'se-input' }),
          ' ',
          SE.el('input', { type: 'text', maxlength: '3', value: 'USD', id: 'se-fx-from', class: 'se-input se-input-cur' }),
          ' → ',
          SE.el('input', { type: 'text', maxlength: '3', value: 'EUR', id: 'se-fx-to', class: 'se-input se-input-cur' }),
          ' ',
          SE.el('button', { class: 'se-btn', onclick: doFx }, SE.t('convertBtn'))
        ),
        SE.el('div', { id: 'se-fx-out', class: 'se-row se-muted' }, '')
      )
    );
    target.parentElement?.insertBefore(box, target);
  }
  async function doFx() {
    const amt = +SE.$('#se-fx-amt').value;
    const from = SE.$('#se-fx-from').value.trim().toUpperCase();
    const to = SE.$('#se-fx-to').value.trim().toUpperCase();
    const out = SE.$('#se-fx-out');
    out.textContent = SE.t('mktConverting');
    const v = await SE.fx.convert(amt, from, to);
    out.textContent = v != null ? `${amt} ${from} = ${v.toFixed(2)} ${to}` : SE.t('mktConvertFailed');
  }
})();
