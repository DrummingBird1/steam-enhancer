#!/usr/bin/env node
// Browser tests of the loaded extension against the local stand-in for Steam (server.js). Nothing here can reach
// the real Steam. Usage: SE_PLAYWRIGHT=<folder with playwright-core> node scripts/e2e/run.js [extension folder]
const assert = require('assert');
const path = require('path');
const { start } = require('./server');
const { ITEMS } = require('./pages');
const { chromium } = require('./browser');

const ext = path.resolve(process.argv[2] || path.join(__dirname, '..', '..'));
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
    await b.worker.evaluate(async () => { const all = await chrome.storage.local.get(null); await chrome.storage.local.remove(Object.keys(all).filter((k) => !/onboarding|changelog/.test(k))); await chrome.storage.local.set({ se_show_onboarding: false, se_show_changelog: false }); });
    const p = await b.ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    try { await fn(p); passed++; console.log(`  OK  ${name}`); }
    catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`); }
    assert.strictEqual(s.posts('/market/sellitem').length, 0, 'the extension tried to list an item');
    await p.close();
  }
  const open = async (p, url, sel) => { await p.goto(url); await p.waitForSelector(sel, { timeout: 15000 }); };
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

  console.log('Accessibility');
  if (process.env.SE_AXE) {
    const axe = require('fs').readFileSync(process.env.SE_AXE, 'utf8');
    for (const [name, go, sel] of [['sell desk', (p) => { s.state.prices[CASE] = { low: 115, median: 300 }; return desk(p, ['103', '104']).then(() => settled(p)); }, '#se-desk'], ['trade summary', (p) => open(p, TRADE, '.se-hold-overlay'), '#se-trade-summary']]) {
      await t(`axe: no serious problem in the ${name}`, async (p) => {
        await go(p);
        await p.evaluate(axe);
        const bad = await p.evaluate((q) => axe.run(q).then((r) => r.violations.filter((v) => /serious|critical/.test(v.impact)).map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)} ${v.nodes[0].failureSummary.slice(0, 160)}`)), sel);
        assert.deepStrictEqual(bad, []);
      });
    }
  } else console.log('  --  skipped: set SE_AXE to axe.min.js');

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
