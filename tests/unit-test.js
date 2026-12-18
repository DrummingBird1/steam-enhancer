#!/usr/bin/env node
// Standalone unit tests for the pure (non-DOM) logic in src/lib/utils.js —
// NOT loaded by the extension. No dependencies (plain Node assert), no
// network. Run with: node tests/unit-test.js
//
// Complements tests/smoke-test.js, which checks live endpoints/markup but
// can't catch a regression in pure parsing/formatting logic. This can, and
// runs instantly with no network calls.

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');

// utils.js does `(function (global) { ... })(window)` and only touches
// `document` inside function bodies we won't call here, so a bare object
// stands in for `window` at load time.
// itad.js attaches to globalThis (it's shared with the service worker), so
// make the fake window the sandbox's own global.
const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ['targets.js', 'migrate.js', 'utils.js', 'currency.js', 'itad.js', 'prices.js', 'wishlist.js', 'chart.js', 'market.js', 'alerts.js', 'health.js', 'steamdata.js', 'wallet-rules.js', 'sell-calc.js', 'trade-summary.js', 'ledger.js', 'library-stats.js', 'playtime.js', 'review-sample.js']) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'extension', 'src', 'lib', file), 'utf8');
  vm.runInContext(src, sandbox, { filename: file });
}
const SE = sandbox.window.SteamEnhancer;
assert.ok(SE, 'SteamEnhancer failed to load onto the fake window');

let failed = 0, passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log(`  OK  ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}`); console.log(`      ${e.message}`); }
}

// Real or doc-shaped API responses, see tests/fixtures/.
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8'));

console.log('SE.parsePrice');
t('plain dollars', () => assert.strictEqual(SE.parsePrice('$19.99'), 19.99));
t('euro comma-decimal', () => assert.strictEqual(SE.parsePrice('19,99 €'), 19.99));
t('thousands + decimal (US style)', () => assert.strictEqual(SE.parsePrice('$1,234.56'), 1234.56));
t('thousands + decimal (EU style)', () => assert.strictEqual(SE.parsePrice('1.234,56 €'), 1234.56));
t('free (english)', () => assert.strictEqual(SE.parsePrice('Free'), 0));
t('free (hebrew)', () => assert.strictEqual(SE.parsePrice('חינם'), 0));
t('shekel symbol', () => assert.strictEqual(SE.parsePrice('₪75.00'), 75));
t('garbage input returns null', () => assert.strictEqual(SE.parsePrice('N/A'), null));
t('empty/null input returns null', () => {
  assert.strictEqual(SE.parsePrice(''), null);
  assert.strictEqual(SE.parsePrice(null), null);
});
// v1.5.0: a lone comma/dot followed by exactly 3 digits is a thousands separator.
t('thousands without decimals (US style)', () => assert.strictEqual(SE.parsePrice('$1,234'), 1234));
t('yen', () => assert.strictEqual(SE.parsePrice('¥ 1,980'), 1980));
t('won', () => assert.strictEqual(SE.parsePrice('₩ 12,000'), 12000));
t('dong (dot thousands)', () => assert.strictEqual(SE.parsePrice('12.000₫'), 12000));
t('chilean peso', () => assert.strictEqual(SE.parsePrice('CLP$ 5.200'), 5200));
t('rupiah with space thousands', () => assert.strictEqual(SE.parsePrice('Rp 150 000'), 150000));
t('ruble with space thousands and trailing dot', () => assert.strictEqual(SE.parsePrice('1 234,56 руб.'), 1234.56));
t('real (BRL)', () => assert.strictEqual(SE.parsePrice('R$ 1.299,90'), 1299.9));
t('millions', () => assert.strictEqual(SE.parsePrice('₩ 1,234,000'), 1234000));
t('kuwaiti dinar keeps 3 decimals', () => assert.strictEqual(SE.parsePrice('2.150 KD'), 2.15));
t('"Free Weekend $19.99" is the price, not free', () => assert.strictEqual(SE.parsePrice('Free Weekend $19.99'), 19.99));
t('"Free to Play" is 0', () => assert.strictEqual(SE.parsePrice('Free to Play'), 0));

console.log('SE.walletRules');
const wallet = (min = 1, step = 1, pub = '0.10') => SE.walletRules.fromWalletInfo({ wallet_market_minimum: min, wallet_currency_increment: step, wallet_fee_percent: '0.05', wallet_publisher_fee_percent_default: pub });
t('known prices on a plain one-cent wallet', () => {
  const r = wallet();
  assert.strictEqual(r.buyerPays(100), 115);
  assert.strictEqual(r.buyerPays(1), 3);
  assert.strictEqual(r.buyerPays(19), 21);
  assert.strictEqual(r.sellerReceives(115), 100);
  assert.strictEqual(r.sellerReceives(3), 1);
  assert.strictEqual(r.sellerReceives(1000), 870);
});
t('a price that can\'t cover the fees gives null, never a number', () => {
  for (const b of [2, 1, 0, -5, NaN, null, undefined, 1.5]) assert.strictEqual(wallet().sellerReceives(b), null);
});
t('every price 1–20,000, steps 1/10/100, minimums 1/3/10: the most the seller can get without the buyer paying more', () => {
  for (const step of [1, 10, 100]) for (const min of [1, 3, 10]) {
    const r = wallet(min, step);
    for (let b = 1; b <= 20000; b++) {
      const got = r.sellerReceives(b);
      if (got === null) { assert.ok(r.buyerPays(min) > b, `${step}/${min}: ${b} was refused but is payable`); continue; }
      assert.ok(r.buyerPays(got) <= b, `${step}/${min}: buyer ${b} would pay ${r.buyerPays(got)}`);
      assert.ok(r.buyerPays(r.toValidPrice(got + step)) > b, `${step}/${min}: ${got} is not the most for ${b}`);
    }
  }
});
t('a wallet with a missing or odd value has no rules', () => {
  const full = { wallet_market_minimum: 1, wallet_currency_increment: 1, wallet_fee_percent: '0.05', wallet_publisher_fee_percent_default: '0.10' };
  assert.ok(SE.walletRules.fromWalletInfo(full));
  for (const k of Object.keys(full)) for (const bad of [null, undefined, '', 'x', -1]) assert.strictEqual(SE.walletRules.fromWalletInfo({ ...full, [k]: bad }), null, `${k}=${bad}`);
  assert.strictEqual(SE.walletRules.fromWalletInfo(null), null);
});
t('an item\'s own publisher fee', () => {
  assert.strictEqual(SE.walletRules.withPublisherFee(wallet(), '0.0').buyerPays(100), 105);
  assert.strictEqual(SE.walletRules.withPublisherFee(wallet(), null).buyerPays(100), 115);
});

console.log('SE.sellCalc');
const SC = SE.sellCalc;
const plainObj = (o) => JSON.parse(JSON.stringify(o));
t('no price stays unknown: {"success":true}, HTML, empty, null, zero', () => {
  for (const o of [{ success: true }, '<html></html>', {}, null, undefined, { lowest_price: '', median_price: 'N/A' }, { lowest_price: '$0.00' }]) {
    const q = SC.quote(o, null, 1);
    assert.deepStrictEqual(plainObj(q), { lowest: null, median: null, highestBuy: null });
    for (const s of ['lowest', 'under', 'buyer', 'manual']) assert.strictEqual(SC.suggest(s, q, wallet()), null);
  }
  const l = SC.line({ buyer: null, amount: 1, have: 1 }, wallet());
  assert.strictEqual(l.problem, 'noPrice');
  assert.strictEqual(l.receive, null);
  assert.strictEqual(l.total, null);
});
t('an order book in another currency is ignored', () => {
  const book = { currency: 3, lowestSell: 500, highestBuy: 400 };
  assert.deepStrictEqual(plainObj(SC.quote({ lowest_price: '$1.20', median_price: '$1.10' }, book, 1)), { lowest: 120, median: 110, highestBuy: null });
  assert.strictEqual(SC.quote(null, book, 3).highestBuy, 400);
});
t('typed prices: only what can be read one way', () => {
  for (const [x, want] of [['1.25', 125], ['1,25', 125], ['3', 300], ['0.5', 50], [' 2.10 ', 210], ['1.147', null], ['1,234.50', null], ['0', null], ['-1', null], ['', null], ['1e3', null], ['NaN', null], [null, null]]) assert.strictEqual(SC.parseTyped(x), want, String(x));
});
t('quantity: total is for the chosen units, and only 1…stack', () => {
  const r = wallet();
  const l = SC.line({ buyer: 115, amount: 3, have: 50, median: 115 }, r);
  assert.strictEqual(l.receive, 100);
  assert.strictEqual(l.total, 300);
  for (const amount of [0, 51, 1.5, null, NaN, '3']) assert.strictEqual(SC.line({ buyer: 115, amount, have: 50 }, r).problem, 'badQuantity', String(amount));
});
t('shows what the buyer really pays (22 → 21)', () => {
  const l = SC.line({ buyer: 22, amount: 1, have: 1, median: 22 }, wallet());
  assert.strictEqual(l.buyer, 21);
  assert.strictEqual(l.receive, 19);
});
t('no wallet rules → nothing is calculated', () => assert.strictEqual(SC.line({ buyer: 100, amount: 1, have: 1 }, null).problem, 'walletUnknown'));
t('price far below usual is marked; no usual price is said', () => {
  assert.strictEqual(SC.risk(100, 100).level, 'none');
  assert.strictEqual(SC.risk(79, 100).level, 'low');
  assert.strictEqual(SC.risk(49, 100).level, 'veryLow');
  assert.strictEqual(SC.risk(100, null).level, 'unknown');
});
t('totals count the lines without an amount', () => assert.deepStrictEqual(plainObj(SC.totals([{ total: 100 }, { total: null }, { total: 50 }])), { total: 150, priced: 2, missing: 1 }));

console.log('SE.tradeSummary');
const TS = SE.tradeSummary;
const it = (assetid, name, more = {}) => ({ appid: '730', contextid: '2', assetid, amount: 1, name, market_hash_name: name, tradable: true, ...more });
t('a missing price is "unpriced", not zero, and blocks the percentage', () => {
  const y = TS.side([it('1', 'A'), it('2', 'B')], (i) => (i.name === 'A' ? 1000 : null));
  assert.strictEqual(y.known, 1000);
  assert.strictEqual(y.unpriced, 1);
  const b = TS.balance(y, TS.side([it('3', 'C')], () => 10));
  assert.strictEqual(b.complete, false);
  assert.strictEqual(b.pct, null);
});
t('values are multiplied by the quantity; an unknown quantity is not assumed to be one', () => {
  assert.strictEqual(TS.side([it('1', 'A', { amount: 50 })], () => 3).known, 150);
  const u = TS.side([it('1', 'A', { amount: null })], () => 3);
  assert.strictEqual(u.known, 0);
  assert.strictEqual(u.unpriced, 1);
});
t('signature: exact copies and quantities, in any order', () => {
  const o = (your) => ({ your, their: [] });
  assert.strictEqual(TS.signature(o([it('1', 'A'), it('2', 'B')])), TS.signature(o([it('2', 'B'), it('1', 'A')])));
  assert.notStrictEqual(TS.signature(o([it('1', 'A')])), TS.signature(o([it('9', 'A')])));
  assert.notStrictEqual(TS.signature(o([it('1', 'A')])), TS.signature(o([it('1', 'A', { amount: 2 })])));
});
t('changes: swapped copy, added, removed, quantity', () => {
  const before = { your: [it('1', 'A')], their: [it('5', 'Knife'), it('6', 'Coin', { amount: 9 }), it('7', 'Old')] };
  const after = { your: [it('1', 'A')], their: [it('8', 'Knife'), it('6', 'Coin', { amount: 1 }), it('9', 'New')] };
  assert.deepStrictEqual(plainObj(TS.changes(before, after)).map((c) => `${c.side}:${c.kind}:${c.name}`), ['their:swapped:Knife', 'their:amount:Coin', 'their:added:New', 'their:removed:Old']);
  assert.strictEqual(TS.changes(before, before).length, 0);
});
t('flags: giving for nothing, same name on both sides, one for many', () => {
  const f = (your, their, price) => plainObj(TS.flags({ your, their }, TS.side(your, price), TS.side(their, price)));
  assert.deepStrictEqual(f([it('1', 'A')], [], () => 5), ['giveOnly']);
  assert.deepStrictEqual(f([it('1', 'A')], [it('2', 'A')], () => 5), ['sameName']);
  assert.deepStrictEqual(f([it('1', 'A')], [2, 3, 4, 5, 6].map((n) => it(String(n), 'c' + n)), (i) => (i.name === 'A' ? 10000 : 5)), ['oneForMany']);
});

console.log('SE.wishlistModel');
const W = SE.wishlistModel;
t('owner steamid from /profiles/ URL', () =>
  assert.strictEqual(W.ownerSteamId('/wishlist/profiles/76561197960287930/', ''), '76561197960287930'));
t('owner steamid from SSR state on a vanity URL (escaped JSON, as served)', () => {
  const ssr = String.raw`[\"wishlistcategories\"],{\"error\":\"WishlistLoadFailed\",\"steamid\":\"76561197960287930\",\"sort\":\"order\",\"filter\":{}}`;
  assert.strictEqual(W.ownerSteamId('/wishlist/id/gabelogannewell/', ssr), '76561197960287930');
  assert.strictEqual(W.ownerSteamId('/wishlist/id/x/', 'nothing here'), null);
});
t('private/empty wishlist → null', () => {
  assert.strictEqual(W.items({ response: {} }), null);
  assert.strictEqual(W.items(undefined), null);
});
const wlItems = W.items(fixture('steam-getwishlist.json'));
const storeMap = W.storeItems(fixture('steam-getitems.json'));
t('wishlist items parsed', () => {
  assert.strictEqual(wlItems.length, 3);
  assert.strictEqual(wlItems[0].appid, '1326470');
});
t('store items: discounted, full price, and failed lookups', () => {
  const sale = storeMap.get('1326470');
  assert.strictEqual(sale.priceCents, 839);
  assert.strictEqual(sale.regularCents, 2999);
  assert.strictEqual(sale.discount, 72);
  const full = storeMap.get('620');
  assert.strictEqual(full.priceCents, 999);
  assert.strictEqual(full.regularCents, 999);
  assert.strictEqual(full.discount, 0);
  assert.strictEqual(storeMap.has('999999999'), false);
});
const itadMap = new Map([['620', { historicalLow: { price: 1.99 }, currentLow: null }], ['1326470', { historicalLow: { price: 8.39 } }]]);
const wlRows = W.buildRows(wlItems, storeMap, itadMap, { 620: 5 });
t('rows: vs-low, at-low, targets, unknown app', () => {
  const byId = Object.fromEntries(wlRows.map((r) => [r.appid, r]));
  assert.strictEqual(byId['620'].vsLow, 402);
  assert.strictEqual(byId['620'].atTarget, false);
  assert.strictEqual(byId['1326470'].atLow, true);
  assert.strictEqual(byId['999999999'].price, null);
  assert.strictEqual(byId['999999999'].name, 'App 999999999');
});
t('summary', () => {
  const s = W.summary(wlRows);
  assert.strictEqual(s.count, 3);
  assert.strictEqual(s.priced, 2);
  assert.strictEqual(Math.round(s.total * 100), 1838);
  assert.strictEqual(Math.round(s.totalRegular * 100), 3998);
  assert.strictEqual(s.onSale, 1);
  assert.strictEqual(s.atLow, 1);
});
t('sort: unknowns last in both directions', () => {
  assert.strictEqual(W.sortRows(wlRows, 'price').map((r) => r.appid).join(','), ['1326470', '620', '999999999'].join(','));
  assert.strictEqual(W.sortRows(wlRows, 'price', -1).map((r) => r.appid).join(','), ['620', '1326470', '999999999'].join(','));
  assert.strictEqual(W.sortRows(wlRows, 'priority').map((r) => r.appid).join(','), ['620', '1326470', '999999999'].join(','));
});
t('sort by lowest price seen and by price per hour (kept hours), unknowns last', () => {
  const rows = W.buildRows(wlItems, storeMap, itadMap, {}, null, { 620: { h: 10, src: 'reviews', n: 40 }, 1326470: { h: 0.2, src: 'own', n: 1 } });
  const byId = Object.fromEntries(rows.map((r) => [r.appid, r]));
  assert.strictEqual(byId['620'].perHour, 1);
  assert.strictEqual(byId['620'].hoursSrc, 'reviews');
  assert.strictEqual(byId['1326470'].perHour, null); // under half an hour says nothing
  assert.strictEqual(byId['999999999'].perHour, null);
  assert.strictEqual(W.sortRows(rows, 'low').map((r) => r.appid).join(','), '620,1326470,999999999');
  assert.strictEqual(W.sortRows(rows, 'perHour').map((r) => r.appid)[0], '620');
  assert.match(W.toCsv(rows).split('\n')[0], /,hours,hoursSrc,perHour,/);
});
t('filter', () => {
  assert.strictEqual(W.filterRows(wlRows, { onSale: true }).map((r) => r.appid).join(','), ['1326470'].join(','));
  assert.strictEqual(W.filterRows(wlRows, { text: 'portal' }).map((r) => r.appid).join(','), ['620'].join(','));
  assert.strictEqual(W.filterRows(wlRows, { maxPrice: 9 }).map((r) => r.appid).join(','), ['1326470'].join(','));
});
t('csv escapes quotes and commas', () => {
  const csv = W.toCsv([{ ...wlRows[0], name: 'A "quoted", name' }]);
  assert.ok(csv.split('\n')[1].includes('"A ""quoted"", name"'));
  assert.ok(csv.startsWith('appid,name,price'));
});

console.log('SE.parseReviewSummary');
t('english tooltip + meta count', () => {
  const r = SE.parseReviewSummary('98% of the 174,783 user reviews in your language are positive', '174783');
  assert.strictEqual(r.pct, 98);
  assert.strictEqual(r.total, 174783);
});
t('german tooltip, no meta: total from the tooltip', () => {
  const r = SE.parseReviewSummary('99 % der 8.757 Nutzerrezensionen in Ihrer Sprache sind positiv.', null);
  assert.strictEqual(r.pct, 99);
  assert.strictEqual(r.total, 8757);
});
t('no percentage → null', () => assert.strictEqual(SE.parseReviewSummary('No user reviews', null), null));

console.log('SE.marketMath');
const MM = SE.marketMath;
t('keep N of each when mass-listing: holds copies back, stack by stack', () => {
  const items = [
    { id: 'a', market_hash_name: 'Gems', amount: 5 },
    { id: 'b', market_hash_name: 'Card', amount: 1 },
    { id: 'c', market_hash_name: 'Card', amount: 1 },
    { id: 'd', market_hash_name: 'Card', amount: 1 }
  ];
  const sel = (keep) => MM.selectForListing(items, keep).map((x) => `${x.item.id}:${x.amount}`).join(' ');
  assert.strictEqual(sel(0), 'a:5 b:1 c:1 d:1');
  assert.strictEqual(sel(1), 'a:4 c:1 d:1');        // first copy of each name stays
  assert.strictEqual(sel(2), 'a:3 d:1');            // two cards stay, the third is listed
  assert.strictEqual(sel(9), '');                    // keeping more than you own lists nothing
  assert.strictEqual(sel(-3), 'a:5 b:1 c:1 d:1');   // nonsense counts as 0
  assert.strictEqual(MM.selectForListing(null, 1).length, 0);
});
t('order book (Market Beta): by-name response → the few numbers used', () => {
  const b = MM.orderBookSummary(fixture('steam-orderbook.json'));
  assert.deepStrictEqual({ ...b }, { currency: 35, highestBuy: 214, lowestSell: 218, buyCount: 331296, sellCount: 23183 });
  assert.strictEqual(MM.orderBookSummary({ data: { success: false } }), null);
  assert.strictEqual(MM.orderBookSummary(null), null);
  // No buy orders: the field is 0 or missing → null, not 0 (nothing to sell into).
  const empty = MM.orderBookSummary({ data: { success: true, data: { eCurrency: 1, amtMaxBuyOrder: 0, amtMinSellOrder: 150 } } });
  assert.strictEqual(empty.highestBuy, null);
  assert.strictEqual(empty.lowestSell, 150);
});
t('price history: Steam\'s `prices` rows → UTC points', () => {
  const pts = MM.historyPoints({ success: true, price_prefix: '₪', prices: [['Dec 11 2014 01: +0', 1.13, '1249'], ['Jan 2 2026 13: +0', '2.5', '7'], ['garbage', 1, '1']] });
  assert.strictEqual(pts.length, 2);
  assert.strictEqual(pts[0].t, Date.UTC(2014, 11, 11, 1));
  assert.strictEqual(pts[1].t, Date.UTC(2026, 0, 2, 13));
  assert.strictEqual(pts[1].v, 2.5);
  assert.strictEqual(MM.historyPoints(null).length, 0);
  assert.strictEqual(MM.historyPoints({ success: false }).length, 0);
});
t('listing status', () => {
  assert.deepStrictEqual({ ...MM.listingStatus(120, 120) }, { status: 'lowest', byCents: 0 });
  assert.deepStrictEqual({ ...MM.listingStatus(120, 110) }, { status: 'undercut', byCents: 10 });
  assert.strictEqual(MM.listingStatus(120, null).status, 'unknown');
});
t('my-listing price cell: buyer pays / you receive, US and EU formats', () => {
  const us = MM.parseMyListingPrice('$1.15\n($1.00)');
  assert.strictEqual(us.buyerCents, 115);
  assert.strictEqual(us.receiveCents, 100);
  const eu = MM.parseMyListingPrice('1,15€ (1,00€)');
  assert.strictEqual(eu.buyerCents, 115);
  assert.strictEqual(eu.receiveCents, 100);
  assert.strictEqual(MM.parseMyListingPrice('₪3.40').receiveCents, null);
});
t('order-book id and listing URL parsing', () => {
  assert.strictEqual(MM.itemNameIdFromHtml('<script>Market_LoadOrderSpread( 176096390 );</script>'), '176096390');
  assert.strictEqual(MM.itemNameIdFromHtml('nothing'), null);
  const l = MM.listingFromUrl('https://steamcommunity.com/market/listings/730/AK-47%20%7C%20Redline%20(Field-Tested)?filter=x');
  assert.strictEqual(l.appid, '730');
  assert.strictEqual(l.name, 'AK-47 | Redline (Field-Tested)');
});

console.log('SE.alerts');
const A = SE.alerts;
t('history: newest first, unread, capped at 50, input untouched', () => {
  let list = [];
  for (let i = 0; i < 55; i++) list = A.add(list, { title: `#${i}` }, 1000 + i);
  assert.strictEqual(list.length, 50);
  assert.strictEqual(list[0].title, '#54');
  assert.strictEqual(A.unreadCount(list), 50);
  const read = A.markAllRead(list);
  assert.strictEqual(A.unreadCount(read), 0);
  assert.strictEqual(A.unreadCount(list), 50);
});
t('quiet hours: same-day and overnight windows', () => {
  const at = (h, m = 0) => new Date(2026, 0, 1, h, m);
  assert.strictEqual(A.inQuietHours(at(23, 30), '23:00', '08:00'), true);
  assert.strictEqual(A.inQuietHours(at(7, 59), '23:00', '08:00'), true);
  assert.strictEqual(A.inQuietHours(at(8, 0), '23:00', '08:00'), false);
  assert.strictEqual(A.inQuietHours(at(13), '12:00', '14:00'), true);
  assert.strictEqual(A.inQuietHours(at(15), '12:00', '14:00'), false);
  assert.strictEqual(A.inQuietHours(at(3), '', '08:00'), false);
  assert.strictEqual(A.inQuietHours(at(3), '25:00', '08:00'), false);
});
t('age labels', () => {
  assert.strictEqual(A.age(0, 5 * 60000), '5m');
  assert.strictEqual(A.age(0, 3 * 3600000), '3h');
  assert.strictEqual(A.age(0, 3 * 86400000), '3d');
});

console.log('SE.currency');
t('steam currency ids', () => {
  assert.strictEqual(SE.currency.isoForSteamId(35), 'ILS');
  assert.strictEqual(SE.currency.isoForSteamId(1), 'USD');
  assert.strictEqual(SE.currency.isoForSteamId(999), null);
  assert.strictEqual(SE.currency.steamIdForIso('eur'), 3);
});
t('effectiveCountry: override > detected > us', () => {
  assert.strictEqual(SE.effectiveCountry({ countryOverride: 'DE' }, 'il'), 'de');
  assert.strictEqual(SE.effectiveCountry({ countryOverride: '' }, 'il'), 'il');
  assert.strictEqual(SE.effectiveCountry({}, null), 'us');
});

t('compareRegions: cheapest first, % vs mine, unsold dropped', () => {
  const r = SE.compareRegions([
    { cc: 'il', amount: 50 }, { cc: 'us', amount: 60 }, { cc: 'tr', amount: 20 }, { cc: 'ru', amount: null }
  ], 'il');
  assert.strictEqual(r.map((x) => x.cc).join(','), 'tr,il,us');
  assert.strictEqual(r[0].pct, -60);
  assert.strictEqual(r[1].mine, true);
  assert.strictEqual(r[2].pct, 20);
  assert.strictEqual(SE.compareRegions([{ cc: 'us', amount: 5 }], 'il')[0].pct, null);
});

console.log('SE.itad (response parsers)');
const GAME = '018d937f-1234-7000-9000-000000000001';
t('lookup: found / not found', () => {
  const g = SE.itad.gameFromLookup(fixture('itad-lookup.json'));
  assert.strictEqual(g.id, GAME);
  assert.strictEqual(g.slug, 'portal-2');
  assert.strictEqual(g.title, 'Portal 2');
  assert.strictEqual(SE.itad.gameFromLookup({ found: false }), null);
  assert.strictEqual(SE.itad.gameFromLookup(undefined), null);
});
t('prices: picks the cheapest deal regardless of order', () => {
  const d = SE.itad.bestDeal(fixture('itad-prices.json'), GAME);
  assert.strictEqual(d.price, 1.99);
  assert.strictEqual(d.shop, 'GOG');
  assert.strictEqual(d.currency, 'USD');
  assert.strictEqual(SE.itad.bestDeal(fixture('itad-prices.json'), 'missing'), null);
});
t('storelow: reads lows[] (v1.4 read .low and never showed a historical low)', () => {
  const l = SE.itad.storeLow(fixture('itad-storelow.json'), GAME);
  assert.strictEqual(l.price, 0.99);
  assert.strictEqual(l.shop, 'Steam');
});
t('history: sorted points, bad rows dropped', () => {
  const pts = SE.itad.historyPoints(fixture('itad-history.json'));
  assert.strictEqual(pts.length, 3);
  assert.ok(pts[0].t < pts[1].t && pts[1].t < pts[2].t);
  assert.strictEqual(pts[0].v, 9.99);
});

console.log('SE.fmtPercent');
t('50% off', () => assert.strictEqual(SE.fmtPercent(20, 10), 50));
t('no discount', () => assert.strictEqual(SE.fmtPercent(10, 10), 0));
t('price increase (negative cut)', () => assert.strictEqual(SE.fmtPercent(10, 20), -100));
t('zero/undefined baseline returns null', () => {
  assert.strictEqual(SE.fmtPercent(0, 10), null);
  assert.strictEqual(SE.fmtPercent(undefined, 10), null);
});

console.log('SE.formatMoney');
t('USD', () => assert.strictEqual(SE.formatMoney(19.99, 'USD', 'en-US'), '$19.99'));
t('null amount renders em-dash', () => assert.strictEqual(SE.formatMoney(null, 'USD'), '—'));
t('NaN amount renders em-dash', () => assert.strictEqual(SE.formatMoney(NaN, 'USD'), '—'));
t('RTL locales: no direction marks (they reorder LTR text around the amount)', () => {
  for (const loc of ['he-IL', 'ar-EG', 'fa-IR']) {
    assert.ok(!/[\u200e\u200f\u061c]/.test(SE.formatMoney(29.99, 'USD', loc)), loc);
  }
});

console.log('SE.chartModel / chartPointAt / chartSince');
const stepPts = [{ t: 0, v: 10 }, { t: 1000, v: 5 }, { t: 3000, v: 8 }];
t('fewer than 2 points → null', () => {
  assert.strictEqual(SE.chartModel([], {}), null);
  assert.strictEqual(SE.chartModel([{ t: 1, v: 1 }], {}), null);
});
t('step path uses H/V segments and finds the low', () => {
  const m = SE.chartModel(stepPts, { w: 100, h: 50, padL: 0, padR: 0, padT: 0, padB: 0 });
  assert.ok(/^M0\.0,0\.0 H33\.3 V50\.0 H100\.0 V20\.0$/.test(m.d), m.d);
  assert.strictEqual(m.low.v, 5);
});
t('line mode uses L segments; unsorted input is sorted', () => {
  const m = SE.chartModel([stepPts[2], stepPts[0], stepPts[1]], { step: false });
  assert.ok(m.d.includes(' L') && !m.d.includes(' H'));
});
t('flat or all-zero series never yields NaN/Infinity', () => {
  for (const v of [5, 0]) {
    const m = SE.chartModel([{ t: 0, v }, { t: 10, v }], {});
    assert.ok(!/NaN|Infinity/.test(m.d), m.d);
  }
});
t('pointAt is the price in effect (step semantics)', () => {
  assert.strictEqual(SE.chartPointAt(stepPts, 999).v, 10);
  assert.strictEqual(SE.chartPointAt(stepPts, 1000).v, 5);
  assert.strictEqual(SE.chartPointAt(stepPts, 99999).v, 8);
});
t('chartSince carries in the price already in effect', () => {
  const r = SE.chartSince(stepPts, 2000);
  assert.strictEqual(r.length, 2);
  assert.strictEqual(r[0].t, 2000);
  assert.strictEqual(r[0].v, 5);
});

console.log('SE.health (page types, misses, report)');
t('pageType: addresses become types, nothing else', () => {
  const H = SE.health;
  assert.strictEqual(H.pageType('store.steampowered.com', '/app/1145350/Hades_II/'), 'store-app');
  assert.strictEqual(H.pageType('store.steampowered.com', '/wishlist/profiles/7656119909117/'), 'store-wishlist');
  assert.strictEqual(H.pageType('store.steampowered.com', '/'), 'store-home');
  assert.strictEqual(H.pageType('steamcommunity.com', '/market/listings/753/Sack%20of%20Gems'), 'market-item');
  assert.strictEqual(H.pageType('steamcommunity.com', '/market/'), 'market');
  assert.strictEqual(H.pageType('steamcommunity.com', '/my/inventory/'), 'inventory');
  assert.strictEqual(H.pageType('steamcommunity.com', '/profiles/76561199091177266/inventory'), 'inventory');
  assert.strictEqual(H.pageType('steamcommunity.com', '/id/someone/games/'), 'library');
  assert.strictEqual(H.pageType('steamcommunity.com', '/tradeoffer/new/'), 'trade-offer');
  assert.strictEqual(H.pageType('example.com', '/app/1'), 'other');
});
t('addMiss: one entry per feature and page, counted, newest first, capped', () => {
  let list = [];
  list = SE.health.addMiss(list, { feature: 'a', page: 'store-app', ts: 1 });
  list = SE.health.addMiss(list, { feature: 'b', page: 'inventory', ts: 2 });
  list = SE.health.addMiss(list, { feature: 'a', page: 'store-app', ts: 3 });
  assert.strictEqual(list.length, 2);
  assert.strictEqual(list[0].feature, 'a');
  assert.strictEqual(list[0].count, 2);
  assert.strictEqual(list[0].ts, 3);
  for (let i = 0; i < 30; i++) list = SE.health.addMiss(list, { feature: 'f' + i, page: 'x', ts: i });
  assert.strictEqual(list.length, 20);
});
t('changedFromDefaults: toggles and numbers only, never strings', () => {
  const defaults = { a: true, b: false, n: 25, itadApiKey: '', customCss: '' };
  const settings = { a: false, b: false, n: 40, itadApiKey: 'SECRET', customCss: 'body{}' };
  assert.deepStrictEqual(Array.from(SE.health.changedFromDefaults(settings, defaults)), ['a=false', 'n=40']);
});
t('diagnostics: the report carries no key, url or id', () => {
  const text = SE.health.diagnostics({
    version: '1.6.0', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.6723.92 Safari/537.36',
    language: 'he', defaults: { a: true }, settings: { a: false, itadApiKey: 'SECRET-KEY', steamWebApiKey: '', customCss: '.x{}' },
    misses: [{ feature: 'storePanel', page: 'store-app', ts: Date.UTC(2026, 10, 10), count: 3 }], now: 0
  });
  assert.ok(text.includes('Steam Enhancer 1.6.0'));
  assert.ok(text.includes('Chrome 130.0.6723.92 on Windows'));
  assert.ok(text.includes('IsThereAnyDeal key set: yes'));
  assert.ok(text.includes('Steam Web API key set: no'));
  assert.ok(text.includes('a=false'));
  assert.ok(text.includes('- storePanel on store-app (x3), last 2026-11-10'));
  assert.ok(!text.includes('SECRET'));
  assert.ok(!text.includes('.x{}'));
});

console.log('SE.steamData.ownedAppIds');
t('owned games reduced to app ids, same shape', () => {
  const r = SE.steamData.ownedAppIds({ response: { game_count: 2, games: [{ appid: 620, name: 'Portal 2', playtime_forever: 900, img_icon_url: 'x' }, { appid: 400, name: 'Portal' }] } });
  assert.strictEqual(JSON.stringify(r), JSON.stringify({ response: { game_count: 2, games: [{ appid: 620 }, { appid: 400 }] } }));
  assert.strictEqual(SE.steamData.ownedAppIds({ response: {} }).response.games.length, 0);   // private profile
  assert.strictEqual(SE.steamData.ownedAppIds(null).response.games.length, 0);
});

console.log('Alerts near the historical low, price stats, region list');
t('nearLow: within X% of the low, never when off', () => {
  assert.strictEqual(SE.alerts.nearLow(12.49, 12.49, 10), true);
  assert.strictEqual(SE.alerts.nearLow(13.5, 12.49, 10), true);   // 8% above
  assert.strictEqual(SE.alerts.nearLow(14, 12.49, 10), false);    // 12% above
  assert.strictEqual(SE.alerts.nearLow(12.49, 12.49, 0), false);  // off
  assert.strictEqual(SE.alerts.nearLow(12.49, null, 10), false);  // no low known
});
t('shouldAnnounceNear: once, then only when lower', () => {
  assert.strictEqual(SE.alerts.shouldAnnounceNear(undefined, 13), true);
  assert.strictEqual(SE.alerts.shouldAnnounceNear(13, 13), false);
  assert.strictEqual(SE.alerts.shouldAnnounceNear(13, 12.5), true);
  assert.strictEqual(SE.alerts.shouldAnnounceNear(13, 14), false);
});
t('priceStats: held days and the last drop', () => {
  const day = 86400000, now = Date.UTC(2026, 10, 10);
  const pts = [{ t: now - 300 * day, v: 30 }, { t: now - 100 * day, v: 15 }, { t: now - 40 * day, v: 30 }];
  const s = SE.itad.priceStats(pts, now);
  assert.strictEqual(s.heldDays, 40);
  assert.strictEqual(s.lastDropDaysAgo, 100);
  assert.strictEqual(s.dropIsCurrent, false);
  const d = SE.itad.priceStats([{ t: now - 90 * day, v: 30 }, { t: now - 3 * day, v: 15 }], now);
  assert.strictEqual(d.dropIsCurrent, true);
  assert.strictEqual(d.heldDays, 3);
  const none = SE.itad.priceStats([{ t: now - 90 * day, v: 15 }, { t: now - 3 * day, v: 30 }], now);
  assert.strictEqual(none.lastDropAt, null);
  assert.strictEqual(SE.itad.priceStats([{ t: now, v: 1 }], now), null);
});
t('parseRegionList: valid codes only, distinct, capped; fallback otherwise', () => {
  const R = SE.currency.parseRegionList;
  assert.strictEqual(R('US, de  pl;tr', ['x']).join(','), 'us,de,pl,tr');
  assert.strictEqual(R('us,us,DE', ['x']).join(','), 'us,de');
  assert.strictEqual(R('usa, 12, ', ['x']).join(','), 'x');
  assert.strictEqual(R('', ['us']).join(','), 'us');
  assert.strictEqual(R('aa bb cc dd ee ff gg hh ii jj kk ll mm nn oo pp', ['x']).length, 15);
});

console.log('SE.appidFromInventoryHash / assetIdFromTileId / steamId64FromAccountId / appIdsFromHrefs');
t('inventory hash → game', () => {
  assert.strictEqual(SE.appidFromInventoryHash('#730'), '730');
  assert.strictEqual(SE.appidFromInventoryHash('#753_6'), '753');
  assert.strictEqual(SE.appidFromInventoryHash('#inventory_76561198000000000_440'), '440');
  assert.strictEqual(SE.appidFromInventoryHash(''), null);
  assert.strictEqual(SE.appidFromInventoryHash('#abc'), null);
});
t('tile id → asset id', () => {
  assert.strictEqual(SE.assetIdFromTileId('730_2_10995123456'), '10995123456');
  assert.strictEqual(SE.assetIdFromTileId('item730_2_42'), '42');
  assert.strictEqual(SE.assetIdFromTileId('empty-slot'), null);
  assert.strictEqual(SE.assetIdFromTileId(undefined), null);
});
t('trade partner account id → SteamID64', () => {
  assert.strictEqual(SE.steamId64FromAccountId('130899538'), '76561198091165266');
  assert.strictEqual(SE.steamId64FromAccountId('not a number'), null);
});
t('store links → distinct app ids', () => {
  const ids = SE.appIdsFromHrefs(['https://store.steampowered.com/app/620/Portal_2/', 'https://store.steampowered.com/app/620/', 'https://store.steampowered.com/app/400/', 'https://store.steampowered.com/']);
  assert.strictEqual(ids.join(','), '620,400');
});

console.log('SE.steamLanguage');
t('page language → Steam API language', () => {
  assert.strictEqual(SE.steamLanguage('de'), 'german');
  assert.strictEqual(SE.steamLanguage('pt-BR'), 'brazilian');
  assert.strictEqual(SE.steamLanguage('zh-TW'), 'tchinese');
  assert.strictEqual(SE.steamLanguage('he'), 'english');
  assert.strictEqual(SE.steamLanguage(''), 'english');
});

console.log('SE.profileKeyFromPath');
t('/id/ vanity URL', () => assert.strictEqual(SE.profileKeyFromPath('/id/gaben/games/'), 'gaben'));
t('/profiles/ steamid64 URL', () => assert.strictEqual(SE.profileKeyFromPath('/profiles/76561197960287930/badges/'), '76561197960287930'));
t('unrelated path returns null', () => assert.strictEqual(SE.profileKeyFromPath('/app/620/'), null));

console.log('SE.el (null-props regression — see v1.2.0 CHANGELOG)');
t('SE.el(tag, null, ...) does not throw', () => {
  // This exact bug shipped in v1.0.0-v1.1.1 and was fixed in v1.2.0: default
  // parameters only cover `undefined`, not an explicitly-passed `null`.
  // Guard against it ever regressing. Needs a minimal `document` shim.
  // SE.el() checks `c instanceof Node` — real browsers always have a global
  // Node constructor; this bare VM sandbox doesn't, so stub one.
  sandbox.Node = function Node() {};
  sandbox.document = {
    createElement: (tag) => ({
      tagName: tag, style: {}, dataset: {}, children: [],
      setAttribute() {}, appendChild(c) { this.children.push(c); },
      // Like ParentNode.append(): strings become text nodes.
      append(...xs) { for (const x of xs) this.children.push(typeof x === 'string' ? { nodeType: 3, textContent: x } : x); },
      addEventListener() {}
    }),
    createTextNode: (text) => ({ nodeType: 3, textContent: text })
  };
  assert.doesNotThrow(() => SE.el('div', null, 'hello'));
});
t('SE.el never writes HTML: no html prop, no string on* handlers, text stays text', () => {
  const made = [];
  sandbox.document.createElement = (tag) => {
    const n = { tagName: tag, style: {}, dataset: {}, children: [], attrs: {}, listeners: [],
      setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); },
      // Like ParentNode.append(): strings become text nodes.
      append(...xs) { for (const x of xs) this.children.push(typeof x === 'string' ? { nodeType: 3, textContent: x } : x); },
      addEventListener(k) { this.listeners.push(k); } };
    Object.defineProperty(n, 'innerHTML', { set() { throw new Error('innerHTML was set'); } });
    made.push(n);
    return n;
  };
  const n = SE.el('a', { html: '<img src=x onerror=alert(1)>', onclick: 'alert(1)', onmouseover: () => {} }, '<b>name</b>');
  assert.strictEqual(n.attrs.html, '<img src=x onerror=alert(1)>', 'html is just an inert attribute now');
  assert.ok(!('onclick' in n.attrs), 'string handler must not become an attribute');
  assert.deepStrictEqual([...n.listeners], ['mouseover']);
  assert.strictEqual(n.children[0].textContent, '<b>name</b>');
});

t('prices in different currencies are never compared', () => {
  const p = (amount, currency, id) => ({ price: { amount, currency }, shop: { id, name: String(id) }, cut: 0 });
  const deals = (...d) => [{ id: 'g', deals: d, lows: d }];
  assert.strictEqual(SE.itad.bestDeal(deals(p(15, 'USD', 35), p(40, 'PLN', 61), p(38, 'PLN', 6)), 'g').price, 38);
  assert.strictEqual(SE.itad.bestDeal(deals(p(15, 'USD', 35), p(12, 'USD', 6)), 'g').price, 12);
  assert.strictEqual(SE.itad.storeLow(deals(p(5, 'USD', 35), p(20, 'PLN', 61)), 'g').price, 20);
});
t('market item page: the item comes from the page data, not the short code in the address', () => {
  const real = JSON.stringify(fixture('market-ssr.json'));
  assert.deepStrictEqual(plainObj(SE.marketMath.itemFromPageData(real)), { appid: '730', name: 'Chroma 2 Case', code: 'G18F91F3004' });
  const odd = JSON.stringify({ loaderData: [JSON.stringify({ appid: 730, initialSelectedBucketID: '★ Karambit | "Doppler" (Factory New)' })] });
  assert.strictEqual(SE.marketMath.itemFromPageData(odd).name, '★ Karambit | "Doppler" (Factory New)');
  // A skin with several wears: the page names no one item (Steam keeps the name in the address instead).
  const wears = JSON.stringify({ loaderData: [JSON.stringify({ appid: 730, initialSelectedBucketID: null, initialFallbackBucketID: 'AK-47 | Redline (Minimal Wear)', listingQuery: { appid: 730, strItemName: 'G1807209A023004' } })] });
  assert.strictEqual(SE.marketMath.itemFromPageData(wears), null);
  for (const bad of ['', 'not json', '{}', JSON.stringify({ loaderData: ['{bad', 'true', JSON.stringify({ appid: 'x', initialSelectedBucketID: 'A' })] })]) {
    assert.strictEqual(SE.marketMath.itemFromPageData(bad), null, bad);
  }
});
t('a deal address that is not https is never a link', () => {
  const d = (url) => [{ id: 'g', deals: [{ price: { amount: 5, currency: 'USD' }, shop: { id: 1, name: 'S' }, cut: 0, url }] }];
  assert.strictEqual(SE.itad.bestDeal(d('javascript:alert(1)'), 'g').url, null);
  assert.strictEqual(SE.itad.bestDeal(d('data:text/html,x'), 'g').url, null);
  assert.strictEqual(SE.itad.bestDeal(d('https://itad.link/abc'), 'g').url, 'https://itad.link/abc');
});
t('bundle: a sum only when every game has a price in the page currency', () => {
  const eur = (price) => ({ price, currency: 'EUR' });
  assert.strictEqual(SE.prices.sumSeparately([eur(10), eur(5)], 2, 'EUR'), 15);
  assert.strictEqual(SE.prices.sumSeparately([eur(10), null], 2, 'EUR'), null);
  assert.strictEqual(SE.prices.sumSeparately([eur(10)], 2, 'EUR'), null);
  assert.strictEqual(SE.prices.sumSeparately([eur(10), { price: 5, currency: 'USD' }], 2, 'EUR'), null);
  assert.strictEqual(SE.prices.sumSeparately([eur(10), eur(5)], 2, null), null);
});
t('a key you deleted does not come back from an old synced copy', () => {
  const r = SE.migrate.splitSettings({ itadApiKey: 'old', steamWebApiKey: 'x', customCss: 'a{}' }, { itadApiKey: '', customCss: '' });
  assert.strictEqual(r.local.itadApiKey, '');
  assert.strictEqual(r.local.steamWebApiKey, 'x');
  assert.strictEqual(r.local.customCss, 'a{}');
  assert.strictEqual(r.sync.itadApiKey, 'old', 'the copy a 1.x computer still reads stays in sync through 2.0.x');
  assert.ok(!('customCss' in r.sync));
});
t('own library: ids, playtime and never played; no list is not an empty library', () => {
  const L = (b) => { const r = SE.steamData.library(b); return r && plainObj({ ...r, appids: [...r.appids], games: r.games.map((g) => [...g]) }); };
  assert.deepStrictEqual(L({ response: { games: [{ appid: 10, playtime_forever: 90, name: 'A', rtime_last_played: 5, img_icon_url: 'x' }, { appid: 20, playtime_forever: 0 }, { appid: 30 }] } }),
    { appids: ['10', '20', '30'], minutes: 90, unplayed: 2, games: [['10', 'A', 90, 5], ['20', '', 0, 0], ['30', '', 0, 0]] });
  assert.strictEqual(L({ response: {} }), null);
  assert.strictEqual(L('<html>'), null);
});

console.log('SE.ledger');
{
  const now = new Date(2026, 11, 18);
  t('month: day and English month, the latest one not after today', () => {
    assert.strictEqual(SE.ledger.month('12 Dec', now), '2026-12');
    assert.strictEqual(SE.ledger.month('Listed: Jan 3', now), '2026-01');
    assert.strictEqual(SE.ledger.month('3 Dec, 2024', now), '2024-12');
    assert.strictEqual(SE.ledger.month('market', now), null);
    assert.strictEqual(SE.ledger.month('no date', now), null);
    // a month later in the year than today is last year's
    assert.strictEqual(SE.ledger.month('5 Dec', new Date(2026, 2, 1)), '2025-12');
    // this month, but a day that has not come yet: last year's
    assert.strictEqual(SE.ledger.month('20 Dec', now), '2025-12');
    assert.strictEqual(SE.ledger.month('Dec 18', now), '2026-12');
  });
  t('month: the five Steam languages we support', () => {
    for (const [text, want] of [['12. Dez.', '2026-12'], ['12 дек.', '2026-12'], ['5 мая', '2026-05'], ['30 ноя', '2026-11'],
      ['12 de dez.', '2026-12'], ['7 out', '2026-10'], ['4 de out. de 2025', '2025-10'], ['12 בדצמ׳', '2026-12'],
      ['20 בינו׳', '2026-01'], ['1 März', '2026-03'], ['2 set.', '2026-09'], ['outlet 3', null]]) {
      assert.strictEqual(SE.ledger.month(text, now), want, text);
    }
  });
  t('months: newest first, a year passes each time the date goes up again', () => {
    assert.deepStrictEqual(plainObj(SE.ledger.months(['18 Dec', '2 Dec', '30 Oct', '20 Dec', '1 Jan', '25 Dec'], now)),
      ['2026-12', '2026-12', '2026-10', '2025-12', '2025-01', '2024-12']);
    // a date with its own year resets the count; an unreadable one is null and does not break the order
    assert.deepStrictEqual(plainObj(SE.ledger.months(['3 Mar', '??', '1 Feb, 2023', '5 Dec'], now)), ['2026-03', null, '2023-02', '2022-12']);
    assert.deepStrictEqual(plainObj(SE.ledger.months([], now)), []);
    // a row a little out of order (or a day ahead in another time zone) is not a year
    assert.deepStrictEqual(plainObj(SE.ledger.months(['19 Dec', '20 Nov', '5 Dec', '20 Oct'], now)), ['2026-12', '2026-11', '2026-12', '2026-10']);
    assert.strictEqual(SE.ledger.month('05 Dec', now), '2026-12');
    assert.strictEqual(SE.ledger.parse('05 Dec').day, 5);
  });
  t('sameCurrency: a sign of another currency is left out, a bare number passes', () => {
    assert.ok(SE.ledger.sameCurrency('$1.00', 'USD'));
    assert.ok(!SE.ledger.sameCurrency('1,00€', 'USD'));
    assert.ok(!SE.ledger.sameCurrency('$1.00', 'EUR'));
    assert.ok(SE.ledger.sameCurrency('R$ 5,00', 'BRL'));
    assert.ok(!SE.ledger.sameCurrency('R$ 5,00', 'USD'));
    assert.ok(SE.ledger.sameCurrency('CDN$ 2.00', 'CAD'));
    assert.ok(SE.ledger.sameCurrency('12.50', 'ILS'));
    assert.ok(SE.ledger.sameCurrency('₪12.50', 'ILS'));
  });
  t('kind: + bought, - sold, anything else is no money', () => {
    assert.strictEqual(SE.ledger.kind(' + '), 'buy');
    assert.strictEqual(SE.ledger.kind('-'), 'sell');
    assert.strictEqual(SE.ledger.kind(''), null);
  });
  const rows = [
    { id: 'a', kind: 'buy', cents: 100, name: 'Case', game: 'G', month: '2026-11', currency: 'USD' },
    { id: 'b', kind: 'sell', cents: 230, name: 'Case', game: 'G', month: '2026-12', currency: 'USD' },
    { id: 'c', kind: 'sell', cents: 115, name: 'Knife', game: 'G', month: '2026-12', currency: 'USD' },
    { id: 'd', kind: 'buy', cents: 900, name: 'Knife', game: 'G', month: '2026-12', currency: 'EUR' }
  ];
  const fee = (c) => Math.round(c / 1.15);
  t('summary: per item and month, fees from the rule, one currency only', () => {
    const s = SE.ledger.summarize(rows, 'USD', fee);
    assert.strictEqual(s.total.bought, 100);
    assert.strictEqual(s.total.sold, 345);
    assert.strictEqual(s.total.received, 200 + 100);
    assert.strictEqual(s.total.fees, 45);
    assert.strictEqual(s.total.net, 200);
    assert.deepStrictEqual(plainObj([...s.otherCurrencies]), ['EUR']);
    const caseRow = s.items.find((i) => i.name === 'Case');
    assert.strictEqual(caseRow.net, 100);
    assert.deepStrictEqual(plainObj(s.months.map((m) => m.key)), ['2026-12', '2026-11']);
    assert.ok(s.feesKnown);
  });
  t('without fee rules a sale is not counted as received', () => {
    const s = SE.ledger.summarize(rows, 'USD', () => null);
    assert.strictEqual(s.feesKnown, false);
    assert.strictEqual(s.total.received, 0);
    assert.strictEqual(s.total.sold, 345);
  });
  t('merge keeps one row per id and drops rows without money', () => {
    const m = SE.ledger.merge([rows[0]], [rows[0], rows[1], { id: 'x', kind: null, cents: 5 }], 10);
    assert.deepStrictEqual(plainObj(m.map((r) => r.id)), ['b', 'a']);
    assert.strictEqual(SE.ledger.merge(rows, [], 2).length, 2);
  });
  t('merge never rewrites a month read earlier; an unknown month is listed last', () => {
    const m = SE.ledger.merge([{ ...rows[1], month: '2025-12', seen: 1 }], [{ ...rows[1], month: '2026-12', seen: 2 }]);
    assert.strictEqual(m[0].month, '2025-12');
    assert.strictEqual(m[0].seen, 1);
    const s = SE.ledger.summarize([rows[0], { ...rows[1], month: null }], 'USD', fee);
    assert.deepStrictEqual(plainObj(s.months.map((x) => x.key)), ['2026-11', '']);
  });
  t('csv: received and fee only for sales, a formula-like name made harmless', () => {
    const csv = SE.ledger.toCsv([rows[1], { ...rows[0], name: '=HYPERLINK()' }], fee).split('\n');
    assert.strictEqual(csv[1], '2026-12,sell,G,Case,USD,2.30,2.00,0.30');
    assert.match(csv[2], /,'=HYPERLINK\(\),USD,1\.00,,$/);
    assert.match(SE.ledger.toCsv([{ ...rows[0], name: 'a\rb' }]), /,"a\rb",/);
  });
}

console.log('SE.libraryStats');
{
  const now = new Date(2026, 11, 18);
  const jan = new Date(2026, 0, 2).getTime() / 1000, old = new Date(2024, 5, 1).getTime() / 1000;
  const games = SE.libraryStats.fromRows([['1', 'Alpha', 0, 0], ['2', 'Beta', 30, jan], ['3', 'Gamma', 600, old], ['4', 'Delta', 120, jan], [null]]);
  t('backlog: never played, under an hour, played this year', () => {
    assert.deepStrictEqual(plainObj(SE.libraryStats.backlog(games, now)), { total: 4, never: 1, underHour: 1, thisYear: 2, minutes: 750 });
    assert.deepStrictEqual(plainObj(SE.libraryStats.filter(games, 'thisYear', now).map((g) => g.name)), ['Beta', 'Delta']);
  });
  t('most played and what to play next', () => {
    assert.deepStrictEqual(plainObj(SE.libraryStats.top(games, 2).map((g) => g.name)), ['Gamma', 'Delta']);
    assert.deepStrictEqual(plainObj(SE.libraryStats.playNext(games).map((g) => g.name)), ['Beta', 'Alpha']);
  });
  t('csv with hours and the last day played', () => {
    const csv = SE.libraryStats.toCsv(games, { 2: 'finished' }).split('\n');
    assert.strictEqual(csv[0], 'appid,name,hours,last_played,mark');
    assert.strictEqual(csv[1], '1,Alpha,0.0,,');
    assert.match(csv[2], /^2,Beta,0\.5,2026-01-0[12],finished$/);
  });
  t('backlog board: buckets, marks move a game to its own bucket, sorting', () => {
    const L = SE.libraryStats;
    const names = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.map((g) => g.name).join(',')]));
    assert.deepStrictEqual(plainObj(names(L.board(games, {}, now))), { never: 'Alpha', underHour: 'Beta', thisYear: 'Beta,Delta', finished: '', skip: '' });
    let marks = L.mark({}, '4', 'finished');
    marks = L.mark(marks, '1', 'skip');
    assert.deepStrictEqual(plainObj(names(L.board(games, marks, now))), { never: '', underHour: 'Beta', thisYear: 'Beta', finished: 'Delta', skip: 'Alpha' });
    assert.deepStrictEqual(plainObj(L.mark(marks, '4', '')), { 1: 'skip' });
    assert.deepStrictEqual(plainObj(L.mark({}, '9', 'bogus')), {});
    assert.strictEqual(L.sortBy(games, 'hours').map((g) => g.name).join(','), 'Gamma,Delta,Beta,Alpha');
    assert.strictEqual(L.sortBy(games, 'last').map((g) => g.name)[0], 'Beta');
    assert.strictEqual(L.sortBy(games, 'name').map((g) => g.name).join(','), 'Alpha,Beta,Delta,Gamma');
  });
}

console.log('SE.playtime');
{
  const P = SE.playtime;
  t('median and reviewers\' median hours, too few reviewers says nothing', () => {
    assert.strictEqual(P.median([3, 1, 2]), 2);
    assert.strictEqual(P.median([4, 1, 3, 2]), 2.5);
    assert.strictEqual(P.median([0, null, 'x']), null);
    const rev = (mins) => ({ reviews: mins.map((m) => ({ author: { playtime_forever: m } })) });
    assert.deepStrictEqual(plainObj(P.fromReviews(rev([600, 1200, 60, 0, 300, 900]))), { h: 10, n: 5 });
    assert.strictEqual(P.fromReviews(rev([600, 1200])), null);
    assert.strictEqual(P.fromReviews(null), null);
  });
  t('price per hour, rounded; nothing under half an hour or without a price', () => {
    assert.strictEqual(P.perHour(19.99, 10), 2);
    assert.strictEqual(P.perHour(10, 3), 3.33);
    assert.strictEqual(P.perHour(10, 0.4), null);
    assert.strictEqual(P.perHour(null, 10), null);
  });
  t('remember keeps the newest games, up to the cap', () => {
    let box = P.remember({}, 1, { h: 2, src: 'own' }, 1);
    box = P.remember(box, 2, { h: 3, src: 'reviews', n: 9 }, 2);
    box = P.remember(box, 3, { h: 4, src: 'reviews', n: 9 }, 3, 2);
    assert.deepStrictEqual(Object.keys(box).sort(), ['2', '3']);
    assert.strictEqual(box['3'].h, 4);
    assert.deepStrictEqual(plainObj(P.remember(box, 4, null, 5, 2)), plainObj(box));
  });
}

console.log('SE.reviewSample');
{
  t('review sample: reduce, filter, best and link', () => {
    const R = sandbox.SteamEnhancer.reviewSample;
    const data = { success: 1, reviews: [
      { recommendationid: '1', voted_up: true, votes_up: 3, review: 'Good  game\nreally', language: 'english', author: { steamid: '76561198000000001', playtime_forever: 600 } },
      { recommendationid: '2', voted_up: false, votes_up: 9, review: 'Too short', author: { steamid: 'x', playtime_forever: 120 } },
      { recommendationid: '3', voted_up: true, votes_up: 0, review: 'a '.repeat(300), author: { playtime_forever: 0 } },
      { recommendationid: '4', voted_up: true, review: 'ok', author: { playtime_forever: 1200 } },
      { recommendationid: '5', review: 'hm', author: { playtime_forever: 300 } },
      { recommendationid: '6', voted_up: true, review: 'fine', author: { playtime_forever: 900 } },
      { review: 'no id' }
    ] };
    const r = plainObj(R.reduce(data));
    assert.strictEqual(r.h, 10); assert.strictEqual(r.n, 5); assert.strictEqual(r.list.length, 6);
    assert.deepStrictEqual(r.list[0], { id: '1', up: true, h: 10, w: 3, v: 3, t: 'Good game really', cut: false, s: '76561198000000001', lang: 'english' });
    assert.strictEqual(r.list[1].s, null); assert.strictEqual(r.list[4].up, null);
    assert.strictEqual(r.list[2].t.length, R.TEXT); assert.strictEqual(r.list[2].cut, true); assert.strictEqual(r.list[2].w, 300);
    assert.strictEqual(R.reduce({ reviews: [{ recommendationid: '9', review: '好玩 很好玩 fun!' }] }).list[0].w, 6);
    assert.deepStrictEqual(plainObj(R.reduce({ reviews: [] })), { h: null, n: 0, list: [] });
    assert.deepStrictEqual(plainObj(R.filter(r.list, { minHours: 10 }).map((x) => x.id)), ['1', '4', '6']);
    assert.deepStrictEqual(plainObj(R.filter(r.list, { rec: 'no' }).map((x) => x.id)), ['2']);
    assert.deepStrictEqual(plainObj(R.filter(r.list, { rec: 'yes', minWords: 2 }).map((x) => x.id)), ['1', '3']);
    assert.strictEqual(R.filter(r.list, {}).length, 6);
    assert.strictEqual(R.best(r.list).id, '2');
    assert.strictEqual(R.best([{ v: 0, t: 'x' }]), null);
    const mixed = [{ id: 'a', v: 50, t: 'x', lang: 'schinese' }, { id: 'b', v: 4, t: 'y', lang: 'german' }, { id: 'c', v: 9, t: 'z', lang: 'german' }];
    assert.strictEqual(R.best(mixed, 'german').id, 'c');
    assert.strictEqual(R.best(mixed, 'french').id, 'a');
    assert.deepStrictEqual(plainObj(R.order(mixed, 'german').map((x) => x.id)), ['b', 'c', 'a']);
    assert.deepStrictEqual(plainObj(R.order(mixed, null).map((x) => x.id)), ['a', 'b', 'c']);
    assert.strictEqual(R.steamLang('pt-BR'), 'brazilian'); assert.strictEqual(R.steamLang('en-US'), 'english');
    assert.strictEqual(R.steamLang('he'), null); assert.strictEqual(R.steamLang(''), null);
    assert.strictEqual(R.url(r.list[0], 413150), 'https://steamcommunity.com/profiles/76561198000000001/recommended/413150/');
    assert.strictEqual(R.url(r.list[1], 413150), null);
    assert.strictEqual(R.url(r.list[0], 'x/../'), null);
  });
}

console.log('SE.alerts digest');
{
  t('one text for several deals: the first few lines, then how many more', () => {
    const d = (n) => ({ title: `Game ${n}`, cut: 50 + n, price: `$${n}.00` });
    assert.strictEqual(SE.alerts.digest([d(1), d(2)]), '−51% Game 1 · $1.00\n−52% Game 2 · $2.00');
    const text = SE.alerts.digest([d(1), d(2), d(3), d(4), d(5), d(6)], 4, (n) => `and ${n} more`).split('\n');
    assert.strictEqual(text.length, 5);
    assert.strictEqual(text[4], 'and 2 more');
    assert.strictEqual(SE.alerts.digest([]), '');
  });
}

console.log('SE.wishlistModel drops');
t('cheaper since the last visit, in the same currency only', () => {
  const W = SE.wishlistModel;
  const rows = [{ appid: '1', name: 'A', price: 5, discount: 50 }, { appid: '2', name: 'B', price: 10, discount: 0 }, { appid: '3', name: 'C', price: null, discount: 0 }];
  const prev = { currency: 'USD', prices: { 1: 1000, 2: 1000, 3: 500 } };
  assert.deepStrictEqual(plainObj(W.drops(prev, rows, 'USD').map((d) => [d.appid, d.was, d.now, d.pct])), [['1', 10, 5, 50]]);
  assert.deepStrictEqual(plainObj(W.drops(prev, rows, 'EUR')), []);
  assert.deepStrictEqual(plainObj(W.drops(null, rows, 'USD')), []);
  assert.deepStrictEqual(plainObj(W.snapshot(rows, 'USD', 7)), { currency: 'USD', ts: 7, prices: { 1: 500, 2: 1000 } });
  // a game without a price this time keeps the last one, in the same currency only
  assert.deepStrictEqual(plainObj(W.snapshot(rows, 'USD', 7, prev).prices), { 1: 500, 2: 1000, 3: 500 });
  assert.deepStrictEqual(plainObj(W.snapshot(rows, 'EUR', 7, prev).prices), { 1: 500, 2: 1000 });
  assert.deepStrictEqual(plainObj(W.filterRows(rows, { minDiscount: 40 }).map((r) => r.appid)), ['1']);
});

console.log('SE.targets');
t('old and new targets, and junk', () => {
  const r = (v) => plainObj(SE.targets.read(v));
  assert.deepStrictEqual(r(20), { amount: 20, currency: null });
  assert.deepStrictEqual(r({ amount: 9.99, currency: 'EUR' }), { amount: 9.99, currency: 'EUR' });
  for (const v of [0, -1, 'x', null, undefined, {}, { amount: 'x' }]) assert.strictEqual(r(v), null);
});
t('a target in euros never fires on a dollar price', () => {
  const c = (tg, p, cur) => SE.targets.check(SE.targets.read(tg), p, cur);
  assert.strictEqual(c({ amount: 20, currency: 'EUR' }, 5, 'USD'), 'otherCurrency');
  assert.strictEqual(c({ amount: 20, currency: 'EUR' }, 20, 'EUR'), 'hit');
  assert.strictEqual(c({ amount: 20, currency: 'EUR' }, 20.01, 'EUR'), 'above');
  assert.strictEqual(c(20, 5, 'USD'), 'hit');
  assert.strictEqual(c(20, null, 'USD'), 'unknown');
});
t('spreadsheet export: a name that looks like a formula is text', () => {
  const csv = SE.wishlistModel.toCsv([{ appid: '1', name: '=HYPERLINK("x")', vsLow: -5 }]);
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`), csv);
  assert.ok(csv.includes(',-5,'), 'a negative number stays a number');
});
t('store currency is what Steam charges in, not the national one', () => {
  for (const [cc, cur] of [['tr', 'USD'], ['ar', 'USD'], ['se', 'EUR'], ['cz', 'EUR'], ['bg', 'EUR'], ['no', 'NOK'], ['il', 'ILS'], ['kz', 'KZT']]) assert.strictEqual(SE.currency.forCountry(cc), cur, cc);
});

// The scheduler is an ES module (the service worker's only one), and its tests take turns with a fake clock.
(async () => {
  console.log('scheduler');
  const { createScheduler } = await import('../extension/src/background/scheduler.js');
  const ta = async (name, fn) => {
    try { await fn(); passed++; console.log(`  OK  ${name}`); }
    catch (e) { failed++; console.log(`FAIL  ${name}`); console.log(`      ${e.message}`); }
  };
  const kit = (stored) => {
    const k = { time: 1e12, saved: stored || null, sent: [] };
    k.s = createScheduler({
      rules: [{ lane: 'm', gapMs: 2500, match: /^m:/ }], now: () => k.time,
      sleep: async (ms) => { k.time += ms; await new Promise((r) => setImmediate(r)); },
      load: async () => k.saved, save: async (v) => { k.saved = JSON.parse(JSON.stringify(v)); }
    });
    k.ask = (name, opt = {}, answer = { ok: true, status: 200 }) => k.s.submit({ url: 'm:' + name, ...opt, run: async () => { k.sent.push([name, k.time]); return answer; } });
    return k;
  };
  const busy = (retryAfter) => ({ ok: false, status: 429, rateLimited: true, retryAfter });
  await ta('one at a time, spaced, at most 24 a minute', async () => {
    const k = kit();
    await Promise.all(Array.from({ length: 30 }, (_, i) => k.ask(String(i))));
    for (let i = 1; i < 30; i++) assert.ok(k.sent[i][1] - k.sent[i - 1][1] >= 2500);
  });
  await ta('a click goes before visible, and visible before background', async () => {
    const k = kit();
    await Promise.all([k.ask('first'), k.ask('bg', { priority: 'background' }), k.ask('vis'), k.ask('click', { priority: 'click' })]);
    assert.deepStrictEqual(k.sent.map((x) => x[0]).slice(-2), ['vis', 'bg']);
    assert.ok(k.sent.findIndex((x) => x[0] === 'click') < k.sent.findIndex((x) => x[0] === 'vis'));
  });
  await ta('429: everything waiting is told at once, nothing more is sent', async () => {
    const k = kit();
    const [a, b2] = await Promise.all([k.ask('a', {}, busy()), k.ask('b')]);
    assert.strictEqual(a.retryAt, 1e12 + 60_000);
    assert.strictEqual(b2.rateLimited, true);
    assert.strictEqual(b2.retryAt, a.retryAt);
    assert.strictEqual(k.sent.length, 1);
    assert.strictEqual((await k.ask('c')).rateLimited, true);
    assert.strictEqual(k.sent.length, 1);
  });
  await ta('the pause grows 1, 5, 15, 60 minutes, and Retry-After can make it longer', async () => {
    const k = kit();
    for (const min of [1, 5, 15, 60, 60]) {
      const r = await k.ask('x', {}, busy());
      assert.strictEqual(Math.round((r.retryAt - k.time) / 60_000), min);
      k.time = r.retryAt + 1;
    }
    const k2 = kit();
    assert.strictEqual((await k2.ask('x', {}, busy('600'))).retryAt - k2.time, 600_000);
  });
  await ta('a restarted worker remembers the pause', async () => {
    const k = kit();
    await k.ask('a', {}, busy());
    const again = kit(k.saved);
    assert.strictEqual((await again.ask('b')).rateLimited, true);
    assert.strictEqual(again.sent.length, 0);
  });
  await ta('closing a page drops what only it asked for', async () => {
    const k = kit();
    const all = [k.ask('a', { group: 'p1', key: 'a' }), k.ask('b', { group: 'p1', key: 'b' }), k.ask('c', { group: 'p1', key: 'c' }), k.ask('c', { group: 'p2', key: 'c' })];
    k.s.cancel('p1');
    const r = await Promise.all(all);
    assert.strictEqual(r[1].cancelled, true);
    assert.strictEqual(r[2].ok, true);
    assert.strictEqual(k.sent.filter((x) => x[0] === 'c').length, 1);
  });

  console.log('SE.migrate');
  const area = (data, opt = {}) => ({
    data, writes: 0,
    async get(keys) { return JSON.parse(JSON.stringify(Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]])))); },
    async set(o) { if (opt.failAt === this.writes++) throw new Error('cut off'); Object.assign(data, JSON.parse(JSON.stringify(o))); }
  });
  for (const v of ['1.4.1', '1.5.0', '1.6.1']) {
    await ta(`upgrade from ${v}: nothing lost, the 1.x keys stay in sync for computers not yet updated, twice is the same as once`, async () => {
      const f = fixture(`storage-${v}.json`);
      const sync = area(f.sync), local = area(f.local);
      const before = JSON.parse(JSON.stringify(f));
      await SE.migrate.run({ sync, local });
      const s = sync.data.se_settings_v1, l = local.data.se_settings_local_v1;
      assert.ok(!('customCss' in s), 'custom CSS still synced');
      for (const k of ['itadApiKey', 'steamWebApiKey']) assert.strictEqual(s[k], before.sync.se_settings_v1[k], `${k} left sync`);
      assert.strictEqual(l.itadApiKey, before.sync.se_settings_v1.itadApiKey);
      assert.strictEqual(l.customCss, before.sync.se_settings_v1.customCss ?? before.local.se_settings_local_v1?.customCss);
      for (const [k, x] of Object.entries(before.sync.se_settings_v1)) if (k in s) assert.deepStrictEqual(s[k], x);
      for (const [a, x] of Object.entries(before.local.se_wishlist_targets)) assert.deepStrictEqual(local.data.se_wishlist_targets[a], { amount: x, currency: null });
      for (const k of Object.keys(before.local)) if (!['se_wishlist_targets', 'se_settings_local_v1'].includes(k)) assert.deepStrictEqual(local.data[k], before.local[k], k);
      const once = JSON.stringify([sync.data, local.data]);
      await SE.migrate.run({ sync, local });
      assert.strictEqual(JSON.stringify([sync.data, local.data]), once);
    });
    await ta(`upgrade from ${v} on two synced computers: the one that updates second keeps its keys`, async () => {
      const f = fixture(`storage-${v}.json`);
      const shared = area(f.sync);
      await SE.migrate.run({ sync: shared, local: area(JSON.parse(JSON.stringify(f.local))) });
      const second = area(JSON.parse(JSON.stringify(f.local)));
      await SE.migrate.run({ sync: shared, local: second });
      if (f.sync.se_settings_v1.itadApiKey) assert.strictEqual(second.data.se_settings_local_v1.itadApiKey, fixture(`storage-${v}.json`).sync.se_settings_v1.itadApiKey);
    });
    await ta(`upgrade from ${v}, cut off at every write and run again`, async () => {
      const clean = fixture(`storage-${v}.json`);
      await SE.migrate.run({ sync: area(clean.sync), local: area(clean.local) });
      for (let at = 0; at < 5; at++) {
        const f = fixture(`storage-${v}.json`);
        await SE.migrate.run({ sync: area(f.sync), local: area(f.local, { failAt: at }) }).catch(() => {});
        const key = f.sync.se_settings_v1.itadApiKey || f.local.se_settings_local_v1?.itadApiKey;
        assert.ok(key, 'the key was lost');
        await SE.migrate.run({ sync: area(f.sync), local: area(f.local) });
        delete f.local.se_before_2_0.at; const c = JSON.parse(JSON.stringify(clean)); delete c.local.se_before_2_0.at;
        assert.deepStrictEqual(f, c);
      }
    });
  }

  console.log(`\n${passed}/${passed + failed} tests passed.`);
  process.exit(failed ? 1 : 0);
})();
