#!/usr/bin/env node
// Browser tests of the loaded extension against the local stand-in for Steam (server.js). Nothing here can reach
// the real Steam. Usage: SE_PLAYWRIGHT=<folder with playwright-core> node tests/e2e/run.js [extension folder]
const assert = require('assert');
const path = require('path');
const { start } = require('./server');
const { ITEMS } = require('./pages');
const { chromium } = require('./browser');

const ext = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'extension'));
const INV = 'https://steamcommunity.com/my/inventory/', TRADE = 'https://steamcommunity.com/tradeoffer/123/', MARKET = 'https://steamcommunity.com/market/';
const CASE = 'Demo Supply Case', RIFLE = 'Demo Rifle | Blue Grid (Field-Tested)', KNIFE = 'Demo Knife | Rare (Factory New)';

(async () => {
  const s = await start();
  const b = await chromium(ext, s.port, { channel: process.env.SE_CHANNEL });
  await new Promise((r) => setTimeout(r, 1500));
  let failed = 0, passed = 0;
  const errors = [];
  async function t(name, fn) {
    s.reset();
    await b.worker.evaluate(async () => { await chrome.storage.sync.clear(); const all = await chrome.storage.local.get(null); await chrome.storage.local.remove(Object.keys(all).filter((k) => !/onboarding|changelog/.test(k))); await chrome.storage.local.set({ se_show_onboarding: false, se_show_changelog: false }); });
    const p = await b.ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    try { await fn(p); passed++; console.log(`  OK  ${name}`); }
    catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`); }
    assert.strictEqual(s.posts('/market/sellitem').length, 0, 'the extension tried to list an item');
    await p.close();
  }
  const open = async (p, url, sel, timeout = 15000) => { await p.goto(url); await p.waitForSelector(sel, { timeout }); };
  const market = () => s.log.filter((e) => /priceoverview|orderbook/.test(e.path));
  // Ticks the given copies and opens the desk.
  async function desk(p, ids) {
    await open(p, INV, '#se-inv-toolbar');
    await p.click('#se-inv-selmode');
    for (const id of ids) await p.locator(`.itemHolder:has([id$="_${id}"]) .se-select-checkbox`).check();
    await p.click('#se-inv-desk');
  }
  const row = (p, n = 0) => p.locator('.se-desk-row').nth(n);
  const settled = (p, n = 0) => p.waitForFunction((i) => { const r = document.querySelectorAll('.se-desk-row')[i]; return r && !/…/.test(r.textContent); }, n, { timeout: 40000 });

  console.log('Inventory and sell desk');
  await t('an untouched inventory asks Steam for no prices', async (p) => {
    await open(p, INV, '#se-inv-toolbar');
    await p.waitForTimeout(6000);
    assert.strictEqual(market().length, 0);
  });
  for (const [what, set] of [['{"success":true}', {}], ['a page instead of data', { overview: 'html' }]]) {
    await t(`no market price (${what}): empty field, no amount, copying is off`, async (p) => {
      Object.assign(s.state, set);
      await desk(p, ['103']);
      await settled(p);
      assert.strictEqual(await row(p).locator('.se-desk-price').inputValue(), '');
      const text = await row(p).innerText();
      assert.match(text, /No price, so nothing is calculated/);
      assert.doesNotMatch(text, /0[.,]03/);
      assert.ok(await row(p).getByRole('button', { name: /Copy price/ }).isDisabled());
      assert.match(await p.locator('.se-desk-total').innerText(), /No total yet/);
    });
  }
  await t('a stack of 50: quantity starts at 1, is shown, and the total follows it', async (p) => {
    s.state.prices[CASE] = { low: 115, median: 115 };
    await desk(p, ['103']);
    await settled(p);
    assert.match(await row(p).innerText(), /50 in this stack/);
    assert.strictEqual(await row(p).locator('.se-desk-amount').inputValue(), '1');
    assert.match(await row(p).locator('.se-desk-get').innerText(), /\$1\.00$/);
    await row(p).locator('.se-desk-amount').fill('3');
    assert.match(await row(p).locator('.se-desk-get').innerText(), /\$3\.00 \(3 × \$1\.00\)/);
    await row(p).locator('.se-desk-amount').fill('51');
    assert.match(await row(p).innerText(), /from 1 to 50/);
  });
  await t('two copies with one name stay two separate rows', async (p) => {
    s.state.prices[RIFLE] = { low: 1000, median: 1000 };
    await desk(p, ['101', '102']);
    assert.match(await row(p, 0).innerText(), /#101/);
    assert.match(await row(p, 1).innerText(), /#102/);
  });
  await t('refresh asks Steam again instead of using a remembered price', async (p) => {
    s.state.prices[CASE] = { low: 115, median: 115 };
    await desk(p, ['103']);
    await settled(p);
    s.state.prices[CASE] = { low: 230, median: 230 };
    await row(p).getByRole('button', { name: /Refresh price/ }).click();
    await p.waitForFunction(() => /2\.30/.test(document.querySelector('.se-desk-market').textContent), null, { timeout: 30000 });
  });
  await t('someone else\'s inventory: no desk', async (p) => {
    s.state.owner = '76561190000000009';
    await desk(p, ['103']);
    await p.waitForFunction(() => /only in your own/.test(document.querySelector('#se-inv-out').textContent));
    assert.strictEqual(await p.locator('#se-desk').count(), 0);
  });
  await t('a wallet without fee data: nothing is calculated', async (p) => {
    delete s.state.wallet.wallet_currency_increment;
    await desk(p, ['103']);
    await p.waitForSelector('#se-desk');
    assert.match(await p.locator('#se-desk').innerText(), /nothing is calculated/);
    assert.strictEqual(await p.locator('.se-desk-row').count(), 0);
  });
  await t('ten items with the keyboard only', async (p) => {
    s.state.items = Array.from({ length: 10 }, (_, i) => ({ ...ITEMS[2], id: String(200 + i), name: `Demo ${i}`, hash: `Demo ${i}`, amount: 2 }));
    await desk(p, s.state.items.map((i) => i.id));
    await p.waitForSelector('.se-desk-row');
    for (let i = 0; i < 10; i++) {
      for (let k = 0; k < 12; k++) {
        await p.keyboard.press('Tab');
        if (await p.evaluate((n) => document.activeElement?.matches('.se-desk-price') && document.activeElement.closest('.se-desk-row') === document.querySelectorAll('.se-desk-row')[n], i)) break;
      }
      await p.keyboard.type('1.15');
    }
    assert.match(await p.locator('.se-desk-total').innerText(), /\$10\.00 for all 10/);
  });

  await t('two quick presses open one desk', async (p) => {
    await desk(p, ['103']);
    await p.evaluate(() => { const b = document.querySelector('#se-inv-desk'); b.click(); b.click(); b.click(); });
    await p.waitForTimeout(1500);
    assert.strictEqual(await p.locator('#se-desk').count(), 1);
    await p.locator('#se-desk').getByRole('button', { name: 'Close' }).click();
    assert.strictEqual(await p.locator('#se-desk').count(), 0);
  });
  await t('a refresh without an answer removes the earlier amount', async (p) => {
    s.state.prices[CASE] = { low: 115, median: 115 };
    await desk(p, ['103']);
    await settled(p);
    s.state.overview = 'html';
    await row(p).getByRole('button', { name: /Refresh price/ }).click();
    await p.waitForFunction(() => /No price, so nothing/.test(document.querySelector('.se-desk-row').innerText), null, { timeout: 30000 });
    assert.strictEqual(await row(p).locator('.se-desk-get').count(), 0);
    assert.ok(await row(p).getByRole('button', { name: /Copy price/ }).isDisabled());
  });
  await t('spare copies: the quantity starts at the number of spares', async (p) => {
    s.state.items = [ITEMS[2]];
    await open(p, INV, '#se-inv-toolbar');
    await p.locator('#se-inv-toolbar').getByRole('button', { name: /spare/i }).click();
    await p.waitForFunction(() => document.querySelector('.se-select-checkbox')?.checked);
    await p.click('#se-inv-desk');
    await p.waitForSelector('.se-desk-row');
    assert.strictEqual(await row(p).locator('.se-desk-amount').inputValue(), '49');
  });
  await t('another copy with the same name gets its own button', async (p) => {
    await open(p, INV, '#se-inv-toolbar');
    for (const id of ['101', '102']) {
      await p.evaluate((i) => window.sel(i), id);
      await p.waitForTimeout(2500);
      await p.locator('.se-desk-one').click();
      await p.waitForFunction((i) => document.querySelector('.se-desk-row')?.innerText.includes(`#${i}`), id, { timeout: 5000 });
    }
  });
  await t('opening another game while pricing: no total of the first one', async (p) => {
    s.state.prices = { [CASE]: { low: 115, median: 115 }, [RIFLE]: { low: 1000, median: 1000 }, [KNIFE]: { low: 900, median: 900 } };
    s.state.priceDelay = 1200;
    await open(p, INV, '#se-inv-toolbar');
    await p.click('#se-inv-value');
    await p.waitForFunction(() => /Known value/.test(document.querySelector('#se-inv-out').textContent), null, { timeout: 20000 });
    await p.evaluate(() => { location.hash = '#440'; });
    await p.waitForTimeout(5000);
    assert.doesNotMatch(await p.locator('#se-inv-out').innerText(), /Known value/);
    const saved = await b.worker.evaluate(() => chrome.storage.local.get('se_inventory_value_history_v1'));
    assert.deepStrictEqual(saved, {});
  });
  await t('an inventory Steam loaded only in part says so', async (p) => {
    s.state.partial = true;
    s.state.prices = { [CASE]: { low: 115, median: 115 } };
    await open(p, INV, '#se-inv-toolbar');
    await p.click('#se-inv-value');
    await p.waitForFunction(() => /only 5 of 2000/.test(document.querySelector('#se-inv-out').textContent), null, { timeout: 20000 });
  });

  console.log('Trade offers');
  await t('a key that stays down never presses Steam\'s button', async (p) => {
    for (const key of ['Enter', ' ']) {
      await open(p, TRADE, '.se-hold-overlay');
      await p.locator('.se-hold-overlay').focus();
      for (let i = 0; i < 70; i++) { await p.keyboard.down(key); await p.waitForTimeout(50); } // down again = auto-repeat
      await p.keyboard.up(key);
      await p.waitForFunction(() => !document.querySelector('#trade_confirmbtn').inert && document.activeElement.id === 'trade_confirmbtn', null, { timeout: 3000 });
      assert.strictEqual(await p.evaluate(() => window.confirmed || 0), 0, `${key} reached Steam's button`);
    }
  });
  const addItem = (p, side, n) => p.evaluate(([q, i]) => {
    const d = document.createElement('div');
    d.className = 'item'; d.id = `item730_2_${i.id}`; d.textContent = i.name;
    d.rgItem = { id: i.id, amount: i.amount, name: i.name, market_hash_name: i.hash, marketable: 1, tradable: 1 };
    document.querySelector(q).append(d);
  }, [side, n]);
  const said = async (p) => (await p.locator('#se-trade-changes').innerText()).trim();
  await t('items you pick in a new offer are not announced', async (p) => {
    await open(p, 'https://steamcommunity.com/tradeoffer/new/?partner=1', '#se-trade-summary');
    await p.waitForTimeout(4000);
    await addItem(p, '#their_slots', ITEMS[3]);
    await addItem(p, '#your_slots', ITEMS[1]);
    await p.waitForTimeout(2500);
    assert.strictEqual(await said(p), '');
  });
  await t('an offer that fills in slowly is not a change, a later one is', async (p) => {
    await open(p, TRADE, '#se-trade-summary');
    assert.ok(await p.locator('#se-trade-summary + #trade_area').count(), 'the summary sits right above both sides of the trade');
    await p.waitForTimeout(1200);
    await addItem(p, '#their_slots', ITEMS[1]);
    await p.waitForTimeout(5000);
    assert.strictEqual(await said(p), '');
    await addItem(p, '#their_slots', ITEMS[3]);
    await p.locator('.se-trade-changed').waitFor({ timeout: 2500 });
  });
  await t('your own edit in a counter-offer is not announced', async (p) => {
    await open(p, TRADE, '#se-trade-summary');
    await p.waitForTimeout(5000);
    await p.locator('#your_slots .item').click();
    await addItem(p, '#your_slots', ITEMS[3]);
    await p.waitForTimeout(2500);
    assert.strictEqual(await said(p), '');
  });
  await t('one offer opened three times is not "earlier offers"', async (p) => {
    s.state.prices = { [CASE]: { low: 10, median: 10 }, [RIFLE]: { low: 1000, median: 1000 } };
    for (let i = 0; i < 3; i++) {
      await open(p, TRADE, '#se-trade-summary');
      await p.getByText(/You give \$5\.00 more than you get/).waitFor({ timeout: 20000 });
      assert.doesNotMatch(await p.locator('#se-trade-body').innerText(), /earlier offer/);
    }
  });
  const mine = (...i) => ({ mine: i, theirs: [] });
  await t('a missing price is "unknown" and there is no percentage', async (p) => {
    s.state.trade = { mine: [ITEMS[3]], theirs: [ITEMS[2]] };
    s.state.prices[CASE] = { low: 10, median: 10 };
    await open(p, TRADE, '#se-trade-summary');
    await p.waitForFunction(() => /\$5\.00/.test(document.querySelector('#se-trade-body').textContent), null, { timeout: 30000 });
    const text = await p.locator('#se-trade-body').innerText();
    assert.match(text, /1 without a price/);
    assert.match(text, /can't be compared/);
    assert.doesNotMatch(text, /\d%/);
  });
  await t('giving items for nothing is pointed out', async (p) => {
    s.state.trade = mine(ITEMS[3]);
    await open(p, TRADE, '#se-trade-summary');
    await p.getByText('You give items and get nothing back.').waitFor({ timeout: 10000 });
  });
  await t('a copy swapped for another with the same name is announced within 2 s and locks the button again', async (p) => {
    s.state.trade = { mine: [ITEMS[3]], theirs: [ITEMS[0]] };
    await open(p, TRADE, '.se-hold-overlay');
    const hold = p.locator('.se-hold-overlay');
    assert.ok(await p.evaluate(() => document.querySelector('#trade_confirmbtn').inert));
    await hold.focus();
    await p.keyboard.down('Enter');
    await p.getByText('Now let go').waitFor({ timeout: 4000 });
    assert.ok(await p.evaluate(() => document.querySelector('#trade_confirmbtn').inert), 'open while the key is down');
    await p.keyboard.up('Enter');
    await p.waitForFunction(() => !document.querySelector('#trade_confirmbtn').inert, null, { timeout: 1000 });
    await p.evaluate(() => { const n = document.querySelector('#their_slots .item'); n.id = 'item730_2_102'; n.rgItem.id = '102'; });
    await p.getByText(/replaced by a different copy/).waitFor({ timeout: 2000 });
    assert.ok(await p.evaluate(() => document.querySelector('#trade_confirmbtn').inert), 'still unlocked after the change');
    assert.strictEqual(await p.evaluate(() => window.confirmed || 0), 0, 'the extension pressed Steam\'s button');
  });
  await t('both sides side by side: items, value and hold days', async (p) => {
    s.state.hold = { mine: 0, theirs: 15 };
    await open(p, TRADE, '#se-trade-sides');
    await p.waitForFunction(() => /15 days/.test(document.querySelector('#se-trade-sides')?.textContent || ''), null, { timeout: 5000 });
    const cells = await p.locator('#se-trade-sides tr').evaluateAll((rows) => rows.map((r) => [...r.children].map((c) => c.textContent.trim())));
    const hold = cells.find((r) => /Trade hold/i.test(r[0]));
    assert.deepStrictEqual(hold.slice(1), ['none', '15 days']);
    assert.ok(cells.find((r) => /value/i.test(r[0])), 'no value row');
    s.state.hold = null;
  });
  await t('trade hold days come from the page; without them nothing is said', async (p) => {
    s.state.hold = { mine: 0, theirs: 15 };
    await open(p, TRADE, '#se-trade-sides');
    await p.waitForFunction(() => /15 days/.test(document.querySelector('#se-trade-sides')?.textContent || ''), null, { timeout: 5000 });
    s.state.hold = null;
    await p.reload();
    await p.waitForSelector('#se-trade-sides');
    await p.waitForTimeout(1500);
    assert.doesNotMatch(await p.locator('#se-trade-sides').innerText(), /hold/i);
  });
  await t('letting go early keeps it locked', async (p) => {
    await open(p, TRADE, '.se-hold-overlay');
    await p.locator('.se-hold-overlay').focus();
    await p.keyboard.down(' ');
    await p.waitForTimeout(700);
    await p.keyboard.up(' ');
    await p.waitForTimeout(2000);
    assert.ok(await p.evaluate(() => document.querySelector('#trade_confirmbtn').inert));
  });

  console.log('My listings');
  await t('market ledger: your own history summed, with fees from the wallet, and kept after a reload', async (p) => {
    s.state.history = [{ sign: '+', price: '$1.00', date: '2 Dec', name: 'Demo Supply Case' }, { sign: '-', price: '$2.30', date: '9 Dec', name: 'Demo Supply Case' },
      { sign: '', price: '$5.00', date: '9 Dec', name: 'Demo Knife | Rare' }];
    await open(p, MARKET, '#se-ledger');
    const text = await p.locator('#se-ledger').innerText();
    assert.match(text, /2 rows[\s\S]*bought \$1\.00 · sold \$2\.30 · fees \$0\.30 · result \+\$1\.00/);
    assert.strictEqual(await p.locator('[id^="history_row_"] .se-market-net').count(), 0, 'a history row got a net amount');
    s.state.history = [];
    await p.reload();
    await p.waitForSelector('#se-ledger');
    assert.match(await p.locator('#se-ledger').innerText(), /2 rows/);
    s.state.history = null;
  });
  await t('market ledger: the year comes from the order of the rows, months in German, Russian, Portuguese and Hebrew, from the acted-on date', async (p) => {
    const y = new Date().getFullYear();
    s.state.history = [{ sign: '+', price: '$1.00', date: '1 Jan', listed: '28 Nov', name: 'A' }, { sign: '-', price: '$2.00', date: '31 Dez', listed: '2 Okt', name: 'B' },
      { sign: '+', price: '$1.00', date: '3 дек.', name: 'C' }, { sign: '+', price: '$1.00', date: '2 de nov.', name: 'D' },
      { sign: '+', price: '$1.00', date: '20 בינו׳', name: 'E' }];
    await open(p, MARKET, '#se-ledger');
    const months = (await b.worker.evaluate(() => chrome.storage.local.get('se_ledger_v1'))).se_ledger_v1.map((r) => `${r.name}:${r.month}`).sort();
    assert.deepStrictEqual(months, [`A:${y}-01`, `B:${y - 1}-12`, `C:${y - 1}-12`, `D:${y - 1}-11`, `E:${y - 1}-01`]);
    assert.doesNotMatch(await p.locator('#se-ledger').innerText(), /unknown/i);
    s.state.history = null;
  });
  await t('one press removes one listing, after a question with its name and price', async (p) => {
    s.state.listings = [{ id: '7001', hash: CASE, buyer: '1.15', receive: '1.00' }, { id: '7002', hash: RIFLE, buyer: '9.00', receive: '7.83' }];
    s.state.prices = { [CASE]: { low: 110, median: 115 }, [RIFLE]: { low: 900, median: 900 } };
    let asked = '';
    p.on('dialog', (d) => { asked = d.message(); d.accept(); });
    await open(p, MARKET, '#se-mylistings');
    await p.locator('#se-mylistings button').first().click();
    await p.waitForSelector('#mylisting_7001 .se-ml-remove', { timeout: 30000 });
    await p.locator('#mylisting_7001 .se-ml-remove').dblclick();
    await p.waitForTimeout(800);
    assert.match(asked, /Demo Supply Case.*\$1\.15/);
    assert.deepStrictEqual(s.posts('/market/removelisting').map((e) => e.path), ['/market/removelisting/7001']);
  });

  await t('a listing whose price can\'t be read is counted apart', async (p) => {
    s.state.listings = [{ id: '7001', hash: CASE, buyer: '1.15', receive: '1.00' }, { id: '7002', hash: RIFLE, buyer: '9.00', receive: '' }];
    await open(p, MARKET, '#se-mylistings');
    await p.waitForFunction(() => /\$1\.00 · 1 without a price/.test(document.querySelector('#se-mylistings').innerText), null, { timeout: 5000 });
  });

  console.log('Store page, wishlist, library');
  const APP = 'https://store.steampowered.com/app/900010/Lantern_Keep/', WISH = 'https://store.steampowered.com/wishlist/profiles/76561190000000001/';
  const regional = () => b.worker.evaluate(() => chrome.storage.sync.set({ se_settings_v1: { showRegionalPricing: true } })); // off unless asked for
  const keys = (o) => b.worker.evaluate((v) => chrome.storage.local.set({ se_settings_local_v1: v }), o);
  await t('without a key: prices by region work, and the rest says what is missing', async (p) => {
    await regional();
    await open(p, APP, '.se-region-table', 60000);
    assert.match(await p.locator('#se-panel').innerText(), /IsThereAnyDeal/);
    assert.strictEqual(await p.locator('#se-panel .se-chart, #se-panel svg').count(), 0);
  });
  await t('with a key: chart, historical low and a visible link to the source', async (p) => {
    await keys({ itadApiKey: 'e2e' });
    await open(p, APP, '#se-panel svg');
    assert.match(await p.locator('#se-panel').innerText(), /\$9\.99 @ Steam/);
    assert.ok(await p.getByText('Price history and lows: IsThereAnyDeal').count());
    assert.ok(s.log.filter((e) => e.host === 'api.isthereanydeal.com').every((e) => e.query.get('key') === 'e2e'));
    assert.ok(s.log.every((e) => e.host === 'api.isthereanydeal.com' || !String([...e.query.values()]).includes('e2e')), 'the key went somewhere else');
  });
  await t('price per hour from the reviewers\' median when you don\'t own it, and says so', async (p) => {
    await open(p, APP, '#se-per-hour');
    const text = await p.locator('#se-per-hour').innerText();
    // Lantern Keep at $11.99, reviewers' median 20 h
    assert.match(text, /Price per hour[\s\S]*0\.60[\s\S]*median 20 h of 7 reviewers/);
    const kept = await b.worker.evaluate(() => chrome.storage.local.get('se_hours_v1'));
    assert.strictEqual(kept.se_hours_v1['900010'].src, 'reviews');
  });
  await t('price per hour from your own hours when you own it', async (p) => {
    await keys({ steamWebApiKey: 'e2e' });
    s.state.owned = [900010];
    await open(p, APP, '#se-per-hour');
    // your own 600 minutes
    assert.match(await p.locator('#se-per-hour').innerText(), /1\.20[\s\S]*your own 10 h/);
    // The review sample may still be asked for (most helpful review); price per hour must not come from it.
    const kept = await b.worker.evaluate(() => chrome.storage.local.get('se_hours_v1'));
    assert.deepStrictEqual([kept.se_hours_v1['900010'].src, kept.se_hours_v1['900010'].h], ['own', 10]);
  });
  await t('review filter and most helpful review from one sample, Steam\'s review section untouched', async (p) => {
    await open(p, APP, '#se-best-review');
    const best = p.locator('#se-best-review');
    assert.match(await best.innerText(), /Most helpful review \(40 found it helpful\)[\s\S]*cozy farming loop/);
    assert.strictEqual(await best.locator('a').getAttribute('href'), 'https://steamcommunity.com/profiles/76561198000000001/recommended/900010/');
    const box = p.locator('#se-review-filters');
    await box.locator('input').first().fill('20');
    await box.locator('select').selectOption('no');
    await box.getByRole('button', { name: 'Apply' }).click();
    await p.waitForSelector('#se-review-filters .se-review-item');
    const out = await box.locator('.se-review-results').innerText();
    assert.match(out, /2 of 8 reviews in the sample match/);
    assert.match(out, /Not recommended · 20 h · 13 words[\s\S]*Too grindy[\s\S]*Not recommended · 40 h · 3 words[\s\S]*Not for me/);
    await box.locator('input').nth(1).fill('100');
    await box.getByRole('button', { name: 'Apply' }).click();
    await p.waitForFunction(() => /No review in the sample matches/.test(document.querySelector('#se-review-filters .se-review-results')?.textContent || ''));
    assert.strictEqual(await p.evaluate(() => document.querySelector('[data-featuretarget="appreviews"]').innerHTML), '', 'wrote into Steam\'s review section');
    assert.strictEqual(await p.evaluate(() => !!document.querySelector('#app_reviews_hash #se-review-filters')), false);
    assert.ok(s.log.filter((e) => e.path.startsWith('/ajaxappreviews/')).length <= 1, 'asked for the sample more than once');
  });
  await t('recent and all-time reviews side by side, with the difference', async (p) => {
    await open(p, APP, '#se-review-compare');
    const text = await p.locator('#se-review-compare').innerText();
    assert.match(text, /Recent[\s\S]*All time[\s\S]*71%[\s\S]*210[\s\S]*94%[\s\S]*12,345/i);
    assert.match(text, /Recent reviews 23 points worse/i);
    assert.strictEqual(await p.locator('#se-review-compare th[scope="col"]').count(), 2);
  });
  await t('a page instead of data is not remembered as an answer, and is in the problem report', async (p) => {
    await regional();
    s.state.notJson = /protondb/;
    await open(p, APP, '.se-region-table', 60000);
    await p.waitForTimeout(1500);
    const all = await b.worker.evaluate(() => chrome.storage.local.get(null));
    assert.ok(!Object.keys(all).some((k) => /^c:proton/.test(k)));
    assert.match(JSON.stringify(all), /page-instead-of-data/);
    s.state.notJson = null;
    await p.reload();
    await p.getByText('PLATINUM').waitFor({ timeout: 15000 });
  });
  await t('wishlist: lows, a target in the store currency, and a paused target in another one', async (p) => {
    await keys({ itadApiKey: 'e2e' });
    await b.worker.evaluate(() => chrome.storage.local.set({ se_wishlist_targets: { 900020: { amount: 8, currency: 'USD' }, 900030: { amount: 900, currency: 'ILS' } } }));
    await open(p, WISH, '.se-wl-credit');
    assert.strictEqual(await p.locator('#se-wl-panel tr.se-wl-hit').count(), 1);
    assert.match(await p.locator('#se-wl-panel').innerText(), /ILS/);
  });
  await t('a target follows the country chosen in Options, as the hourly check does', async (p) => {
    await b.worker.evaluate(() => chrome.storage.sync.set({ se_settings_v1: { countryOverride: 'de' } }));
    await open(p, APP, '#se-panel input[type=number]');
    await p.locator('#se-panel input[type=number]').first().fill('9.5');
    await p.locator('#se-panel input[type=number]').first().blur();
    await p.waitForTimeout(400);
    const saved = await b.worker.evaluate(() => chrome.storage.local.get('se_wishlist_targets'));
    assert.deepStrictEqual(Object.values(saved.se_wishlist_targets), [{ amount: 9.5, currency: 'EUR' }]);
  });
  await t('the page never gets the API keys', async (p) => {
    await keys({ itadApiKey: 'secret-itad', steamWebApiKey: 'secret-steam' });
    await p.addInitScript(() => { window.heard = []; document.addEventListener('se-ready', (e) => window.heard.push(JSON.stringify(e.detail ?? null))); });
    await open(p, APP, '#se-panel');
    const heard = await p.evaluate(() => window.heard);
    assert.ok(heard.length, 'the event was not seen at all');
    assert.ok(!/secret/.test(heard.join()), heard.join().slice(0, 200));
  });
  await t('undercut: your own listing and buy order are not "the lowest listing"', async (p) => {
    await open(p, `https://steamcommunity.com/market/listings/730/${encodeURIComponent(CASE)}`, '#se-mkt-tools');
    await p.locator('#se-mkt-tools button').first().click();
    await p.waitForFunction(() => /\d/.test(document.querySelector('#se-mkt-out').textContent), null, { timeout: 15000 });
    assert.match(await p.locator('#se-mkt-out').innerText(), /1\.15/);
  });
  await t('today\'s market item page: the tools ask about the item, not the short code in the address', async (p) => {
    s.state.prices = { [CASE]: { low: 110, median: 115 } };
    await open(p, 'https://steamcommunity.com/market/listings/730/G18F91F3004', '#se-mkt-tools.se-market-float');
    await p.locator('#se-mkt-tools button', { hasText: /sales/i }).first().click();
    await p.waitForFunction(() => /\d/.test(document.querySelector('#se-mkt-out').textContent), null, { timeout: 15000 });
    const asked = s.log.filter((e) => e.path === '/market/priceoverview/').map((e) => e.query.get('market_hash_name'));
    assert.deepStrictEqual([...new Set(asked)], [CASE]);
    assert.strictEqual(await p.locator('#CommunityTemplate [class^="se-"]').count(), 0, 'something went inside the React tree');
  });
  await t('library with your own key: all games and playtime, not only the rows on the page', async (p) => {
    await keys({ steamWebApiKey: 'e2e' });
    await open(p, 'https://steamcommunity.com/id/demo/games', '#se-library-toolbar');
    assert.match(await p.locator('#se-library-toolbar').innerText(), /3 games[\s\S]*11 hours played · 1 never played/);
  });
  await t('library insights: backlog, most played and what to play next from your own key', async (p) => {
    await keys({ steamWebApiKey: 'e2e' });
    await open(p, 'https://steamcommunity.com/id/demo/games', '#se-library-insights-btn');
    await p.click('#se-library-insights-btn');
    const text = await p.locator('#se-library-insights').innerText();
    assert.match(text, /Never played: 1/);
    assert.match(text, /Under 1 hour: 0/);
    assert.match(text, /Played this year: 1/);
    assert.match(text, /Most played[\s\S]*Lantern Keep[\s\S]*Rustline Courier/i);
    assert.match(text, /What to play next[\s\S]*Orbit Gardeners/i);
    assert.ok(await p.evaluate(() => document.activeElement.closest('#se-library-insights') !== null), 'focus did not move into the panel');
    await p.keyboard.press('Enter');
    assert.strictEqual(await p.locator('#se-library-insights').count(), 0);
  });
  await t('backlog board: mark a game finished, sort, and the mark is kept', async (p) => {
    await keys({ steamWebApiKey: 'e2e' });
    await open(p, 'https://steamcommunity.com/id/demo/games', '#se-library-insights-btn');
    await p.click('#se-library-insights-btn');
    const panel = p.locator('#se-library-insights');
    await p.getByRole('button', { name: /Played this year: 1/ }).click();
    await panel.locator('select.se-lib-mark').first().selectOption('finished');
    await p.waitForFunction(() => /Finished: 1/.test(document.querySelector('#se-library-insights').textContent));
    assert.match(await panel.innerText(), /Played this year: 0/);
    const marks = await b.worker.evaluate(() => chrome.storage.local.get('se_backlog_v1'));
    assert.deepStrictEqual(marks.se_backlog_v1, { 900010: 'finished' });
    await p.getByRole('button', { name: /Finished: 1/ }).click();
    assert.match(await panel.locator('.se-lib-list').first().innerText(), /Lantern Keep/);
    assert.strictEqual(await p.getByRole('button', { name: /Finished: 1/ }).getAttribute('aria-pressed'), 'true');
    await panel.getByLabel('Sort the list').selectOption('hours');
    await p.reload();
    await p.click('#se-library-insights-btn');
    assert.match(await panel.innerText(), /Finished: 1/);
  });
  await t('wishlist: sort by lowest price seen and by price per hour from kept hours', async (p) => {
    await keys({ itadApiKey: 'e2e' });
    await b.worker.evaluate(() => chrome.storage.local.set({ se_hours_v1: { 900060: { h: 50, src: 'reviews', n: 9, ts: 1 }, 900010: { h: 2, src: 'own', n: 1, ts: 2 } } }));
    await open(p, WISH, '.se-wl-table');
    await p.locator('.se-wl-panel select, #se-wl-panel select').first().selectOption('perHour');
    await p.waitForFunction(() => /Northbound/.test(document.querySelectorAll('.se-wl-table tr')[1]?.textContent || ''));
    const head = await p.locator('.se-wl-table tr').first().innerText();
    assert.match(head, /Per hour/i);
    await p.locator('.se-wl-panel select, #se-wl-panel select').first().selectOption('low');
    await p.waitForFunction(() => /Northbound/.test(document.querySelectorAll('.se-wl-table tr')[1]?.textContent || ''));
  });
  await t('wishlist: what got cheaper since the last visit, and a minimum discount', async (p) => {
    await b.worker.evaluate(() => chrome.storage.local.set({ se_wl_seen_v1: { '76561190000000001': { currency: 'USD', ts: Date.now() - 7 * 86400000, prices: { 900010: 1999, 900030: 2999 } } } }));
    await open(p, WISH, '.se-wl-drops:not([hidden])');
    const drops = await p.locator('.se-wl-drops').innerText();
    assert.match(drops, /1 cheaper since/);
    assert.match(drops, /Lantern Keep[\s\S]*\$19\.99 → \$11\.99/);
    assert.doesNotMatch(drops, /Rustline/);
    const seen = await b.worker.evaluate(() => chrome.storage.local.get('se_wl_seen_v1'));
    assert.strictEqual(seen.se_wl_seen_v1['76561190000000001'].prices['900010'], 1199);
    await p.fill('input[aria-label="Min. discount %"]', '50');
    await p.waitForFunction(() => !/Lantern Keep/.test(document.querySelector('.se-wl-table')?.textContent || ''), null, { timeout: 3000 });
    const names = await p.locator('.se-wl-table').innerText();
    assert.match(names, /Orbit Gardeners/);
    assert.doesNotMatch(names, /Lantern Keep/);
  });
  await t('library without a key: only the games on the page, and no playtime', async (p) => {
    await open(p, 'https://steamcommunity.com/id/demo/games', '#se-library-toolbar');
    const text = await p.locator('#se-library-toolbar').innerText();
    assert.match(text, /2 games/);
    assert.doesNotMatch(text, /hours played/);
  });

  console.log('Extension pages and first run');
  await t('first run offers a start without a key', async (p) => {
    await b.worker.evaluate(() => chrome.storage.local.set({ se_show_onboarding: true }));
    await open(p, APP, '#se-onboard-modal');
    assert.ok(await p.evaluate(() => document.activeElement.matches('.se-ob-start')));
    await p.keyboard.press('Enter');
    assert.strictEqual(await p.locator('#se-onboard-modal').count(), 0);
  });
  await t('popup: without access to Steam it says so and offers to allow it', async (p) => {
    await p.addInitScript(() => { chrome.permissions.contains = async () => !!window.granted; chrome.permissions.request = async () => { window.granted = true; return true; }; });
    await p.goto(`chrome-extension://${b.id}/src/popup/popup.html`);
    await p.locator('#access').waitFor({ state: 'visible', timeout: 3000 });
    await p.click('#grant');
    await p.locator('#access').waitFor({ state: 'hidden', timeout: 3000 });
  });
  await t('first install opened a welcome page', async () => {
    assert.ok(b.ctx.pages().some((x) => /\/src\/whatsnew\/whatsnew\.html\?welcome/.test(x.url())), b.ctx.pages().map((x) => x.url()).join(' '));
  });
  await t('popup after an update: a short summary that can be closed, and the what\'s-new link stays', async (p) => {
    await b.worker.evaluate((v) => chrome.storage.local.set({ se_update_summary: { version: v, from: '1.6.1', open: true } }), await b.worker.evaluate(() => chrome.runtime.getManifest().version));
    await p.goto(`chrome-extension://${b.id}/src/popup/popup.html`);
    await p.locator('#update').waitFor({ state: 'visible', timeout: 3000 });
    assert.ok((await p.locator('#update-lines li').count()) >= 3);
    await p.click('#update-close');
    assert.ok(await p.locator('#update').isHidden());
    assert.ok(await p.evaluate(() => document.activeElement.id === 'whatsnew'));
    assert.strictEqual((await b.worker.evaluate(() => chrome.storage.local.get('se_update_summary'))).se_update_summary.open, false);
    await p.reload();
    await p.waitForTimeout(300);
    assert.ok(await p.locator('#update').isHidden());
    assert.ok(await p.locator('#whatsnew').isVisible());
  });
  for (const [where, page] of [['popup', 'src/popup/popup.html'], ['settings', 'src/options/options.html'], ['what\'s-new page', 'src/whatsnew/whatsnew.html']]) {
    await t(`the ${where} links to the Solvaris page, Ko-fi, Buy Me a Coffee and Patreon`, async (p) => {
      await p.goto(`chrome-extension://${b.id}/${page}`);
      const hrefs = await p.$$eval('a[href]', (as) => as.map((a) => a.href));
      for (const u of ['https://solvaris-website.pages.dev/projects/steam-enhancer/', 'https://ko-fi.com/solvaris1', 'https://buymeacoffee.com/solvaris', 'https://www.patreon.com/c/Solvaris']) assert.ok(hrefs.includes(u), `${u} missing`);
    });
  }
  await t('the what\'s-new page lists what is new, changed and fixed, in the package', async (p) => {
    await p.goto(`chrome-extension://${b.id}/src/whatsnew/whatsnew.html?from=1.6.1`);
    assert.match(await p.locator('h1').innerText(), /What's new in Steam Enhancer \d/);
    assert.match(await p.locator('#subtitle').innerText(), /updated from 1\.6\.1/);
    for (const id of ['new', 'changed', 'fixed']) assert.ok((await p.locator(`#${id} li`).count()) >= 3, id);
  });
  await t('compact mode is a setting and changes Steam pages', async (p) => {
    await b.worker.evaluate(() => chrome.storage.sync.set({ se_settings_v1: { compactMode: true } }));
    await open(p, APP, '#se-panel');
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains('se-compact')));
  });
  await t('settings: keyboard shortcuts with translated names, and a backup holds the new data but no keys', async (p) => {
    await keys({ steamWebApiKey: 'secret-e2e' });
    await b.worker.evaluate(() => chrome.storage.local.set({ se_backlog_v1: { 900010: 'finished' }, se_hours_v1: { 900010: { h: 2, src: 'own', n: 1, ts: 1 } } }));
    await p.goto(`chrome-extension://${b.id}/src/options/options.html`);
    await p.waitForSelector('.shortcuts li');
    const list = await p.locator('.shortcuts').innerText();
    assert.match(list, /Open your Steam wishlist/);
    assert.match(list, /Look up this game on IsThereAnyDeal/);
    assert.ok(await p.getByRole('button', { name: 'Change shortcuts' }).count());
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /^Export/ }).click()]);
    const backup = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert.deepStrictEqual(backup.local.se_backlog_v1, { 900010: 'finished' });
    assert.ok(backup.local.se_hours_v1['900010']);
    assert.doesNotMatch(JSON.stringify(backup), /secret-e2e/);
  });
  await t('popup with access: no such message', async (p) => {
    await p.goto(`chrome-extension://${b.id}/src/popup/popup.html`);
    await p.waitForTimeout(400);
    assert.ok(await p.locator('#access').isHidden());
  });

  console.log('Accessibility');
  if (process.env.SE_AXE) {
    const axe = require('fs').readFileSync(process.env.SE_AXE, 'utf8');
    for (const [name, go, sel] of [['sell desk', (p) => { s.state.prices[CASE] = { low: 115, median: 300 }; return desk(p, ['103', '104']).then(() => settled(p)); }, '#se-desk'], ['trade summary', (p) => open(p, TRADE, '.se-hold-overlay'), '#se-trade-summary'],
      ['game page panel', async (p) => { await regional(); await keys({ itadApiKey: 'e2e' }); await open(p, APP, '#se-panel svg'); await p.locator('.se-region-table').waitFor({ timeout: 60000 }); }, '#se-panel'],
      ['wishlist panel', async (p) => { await keys({ itadApiKey: 'e2e' }); await open(p, WISH, '.se-wl-credit'); }, '#se-wl-panel'],
      ['library insights', async (p) => { await keys({ steamWebApiKey: 'e2e' }); await open(p, 'https://steamcommunity.com/id/demo/games', '#se-library-insights-btn'); await p.click('#se-library-insights-btn'); }, '#se-library-insights'],
      ['market ledger', async (p) => { s.state.history = [{ sign: '+', price: '$1.00', date: '2 Dec', name: 'Demo Supply Case' }, { sign: '-', price: '$2.30', date: '9 Dec', name: 'Demo Supply Case' }]; await open(p, MARKET, '#se-ledger'); await p.click('#se-ledger summary'); }, '#se-ledger'],
      ['what\'s-new page', async (p) => { await p.goto(`chrome-extension://${b.id}/src/whatsnew/whatsnew.html?from=1.6.1`); await p.waitForTimeout(300); }, 'body'],
      ['options page', async (p) => { await p.goto(`chrome-extension://${b.id}/src/options/options.html`); await p.waitForTimeout(500); }, 'body'],
      ['popup', async (p) => { await p.goto(`chrome-extension://${b.id}/src/popup/popup.html`); await p.waitForTimeout(500); }, 'body']]) {
      await t(`axe: no serious problem in the ${name}`, async (p) => {
        await go(p);
        await p.evaluate(axe);
        const bad = await p.evaluate((q) => axe.run(q).then((r) => r.violations.filter((v) => /serious|critical/.test(v.impact)).map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)} ${v.nodes[0].failureSummary.slice(0, 160)}`)), sel);
        assert.deepStrictEqual(bad, []);
      });
    }
  } else console.log('  --  skipped: set SE_AXE to axe.min.js');

  console.log('Speed');
  const time = async (p, start, done) => p.evaluate(async ([a, d]) => {
    const t0 = performance.now();
    (0, eval)(a);
    while (!(0, eval)(d)) await new Promise((r) => requestAnimationFrame(r));
    return performance.now() - t0;
  }, [start, done]);
  await t('a game page: at most 50 ms of script', async (p) => {
    await keys({ itadApiKey: 'e2e' });
    const cdp = await b.ctx.newCDPSession(p);
    await cdp.send('Performance.enable');
    const runs = [];
    for (let i = 0; i < 3; i++) {
      await open(p, APP, '#se-panel svg');
      await p.waitForTimeout(1500);
      runs.push((await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'ScriptDuration').value * 1000);
    }
    runs.sort((a, c) => a - c);
    console.log(`      script ${runs.map((r) => r.toFixed(0)).join(' / ')} ms`);
    assert.ok(runs[1] <= 50, `${runs[1]} ms`);
  });
  const many = (n) => Array.from({ length: n }, (_, i) => ({ ...ITEMS[3], id: String(100000 + i), name: `Demo ${i}`, hash: `Demo ${i}` }));
  await t('the desk with 100 items opens within 300 ms', async (p) => {
    s.state.items = many(100);
    await open(p, INV, '#se-inv-toolbar');
    await p.click('#se-inv-selmode');
    await p.waitForTimeout(1800);
    await p.evaluate(() => document.querySelectorAll('.se-select-checkbox').forEach((c) => c.click()));
    const ms = await time(p, "document.querySelector('#se-inv-desk').click()", "document.querySelectorAll('.se-desk-row').length === 100");
    console.log(`      ${ms.toFixed(0)} ms`);
    assert.ok(ms <= 300, `${ms} ms`);
  });
  await t('5,000 items: the filter answers within 150 ms after the typing pause, memory grows by at most 40 MB', async (p) => {
    s.state.items = many(5000);
    await open(p, INV, '#se-inv-toolbar');
    const cdp = await b.ctx.newCDPSession(p);
    await cdp.send('Performance.enable');
    const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1048576; };
    const before = await heap();
    const type = (v) => `(() => { const i = document.querySelector('#se-inv-filter'); i.value = '${v}'; i.dispatchEvent(new Event('input')); })()`;
    const shown = (n) => `[...document.querySelectorAll('.itemHolder')].filter((e) => e.style.display !== 'none').length === ${n}`;
    const first = await time(p, type('demo 4999'), shown(1)) - 150; // 150 ms is the typing pause itself
    const again = await time(p, type('demo 499'), shown(11)) - 150;
    const grew = await heap() - before;
    console.log(`      first ${first.toFixed(0)} ms, again ${again.toFixed(0)} ms, memory +${grew.toFixed(1)} MB`);
    assert.ok(again <= 150 && first <= 150, `${first} / ${again} ms`);
    assert.ok(grew <= 40, `${grew} MB`);
  });

  // Last: the extension then really waits before asking Steam again.
  console.log('Rate limit');
  await t('too many requests: pricing stops and says so', async (p) => {
    s.state.overview = 429;
    await desk(p, ['101', '103', '104']);
    await p.waitForFunction(() => /slow down/.test(document.querySelector('.se-desk-status')?.textContent), null, { timeout: 30000 });
    const n = market().length;
    await p.waitForTimeout(6000);
    assert.strictEqual(market().length, n);
  });

  const outside = [...new Set(s.log.map((e) => e.host))];
  console.log(`\nhosts asked: ${outside.join(' ')}\npage errors: ${errors.length ? errors.join(' | ') : 'none'}\n${passed}/${passed + failed} browser tests passed.`);
  await b.close();
  s.stop();
  process.exit(failed || errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
