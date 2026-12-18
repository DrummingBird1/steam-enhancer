#!/usr/bin/env node
// Right-to-left and zoom: our panels in Hebrew, German and Portuguese at 100% and 200% zoom (a window half as wide), on
// the local stand-in for Steam. Nothing may stick out of its panel. Usage as run.js; pass a folder to save pictures.
const fs = require('fs');
const path = require('path');
const { start } = require('./server');
const { chromium } = require('./browser');
const { ITEMS } = require('./pages');

const root = path.join(__dirname, '..', '..'), shots = process.argv[2];
// Elements that end outside their panel, and text cut off without a scroll bar.
const overflow = (sel) => {
  const box = document.querySelector(sel), b = box.getBoundingClientRect(), out = [];
  const scrolls = (n) => { for (let x = n.parentElement; x && box.contains(x); x = x.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(x).overflowX)) return true; return false; };
  if (b.left < -1 || b.right > innerWidth + 1) out.push(`the panel itself: ${Math.round(b.left)}..${Math.round(b.right)} in a window of ${innerWidth}`);
  for (const n of box.querySelectorAll('*')) {
    const r = n.getBoundingClientRect();
    if (r.width && (r.left < b.left - 1 || r.right > b.right + 1) && !scrolls(n) && !n.closest('svg')) out.push(`${n.tagName}.${n.className}: ${n.textContent.slice(0, 40)}`);
  }
  for (const f of box.querySelectorAll('.se-desk-fields')) {
    const r = f.getBoundingClientRect();
    for (const n of f.querySelectorAll('input, select')) { const c = n.getBoundingClientRect(); if (c.left < r.left - 1 || c.right > r.right + 1) out.push(`${n.tagName} sticks out of its column`); }
  }
  return out;
};

(async () => {
  let failed = 0, n = 0;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  for (const [locale, dir] of [['he', 'rtl'], ['de', 'ltr'], ['pt-BR', 'ltr']]) {
    const s = await start(), b = await chromium(path.join(root, 'extension'), s.port, { locale, channel: process.env.SE_CHANNEL });
    await new Promise((r) => setTimeout(r, 1500));
    await b.worker.evaluate(() => Promise.all([chrome.storage.sync.set({ se_settings_v1: { showRegionalPricing: true, regionalCountries: 'us, de' } }), chrome.storage.local.set({ se_show_onboarding: false, se_show_changelog: false, se_settings_local_v1: { itadApiKey: 'e2e', steamWebApiKey: 'e2e' } })]));
    s.state.prices = { [ITEMS[2].hash]: { low: 115, median: 300 } };
    s.state.hold = { mine: 0, theirs: 15 };
    s.state.history = [{ sign: '+', price: '$1.00', date: '2 Dec', name: 'Demo Supply Case' }, { sign: '-', price: '$2.30', date: '9 Nov', name: 'Demo Supply Case' }];
    for (const width of [1280, 640]) {
      const p = await b.ctx.newPage();
      await p.setViewportSize({ width, height: 800 });
      const check = async (name, sel) => {
        n++;
        const bad = await p.evaluate(overflow, sel);
        const d = await p.evaluate((q) => getComputedStyle(document.querySelector(q)).direction, sel);
        if (d !== dir) bad.push(`direction is ${d}`);
        if (shots) await p.locator(sel).screenshot({ path: path.join(shots, `${locale}-${width}-${name}.png`) });
        if (bad.length) failed++;
        console.log(`${bad.length ? 'FAIL' : '  OK'}  ${locale} ${width}px ${name}${bad.length ? `\n      ${bad.slice(0, 4).join('\n      ')}` : ''}`);
      };
      await p.goto('https://store.steampowered.com/app/900010/');
      await p.waitForSelector('.se-region-table', { timeout: 60000 });
      await p.waitForSelector('#se-per-hour');
      await p.waitForSelector('#se-review-compare');
      await check('game page', '#se-panel');
      await p.goto('https://store.steampowered.com/wishlist/profiles/76561190000000001/');
      await p.waitForSelector('.se-wl-credit');
      await check('wishlist', '#se-wl-panel');
      await p.goto('https://steamcommunity.com/id/demo/inventory/');
      await p.waitForSelector('#se-inv-toolbar');
      await check('inventory tools', '#se-inv-toolbar');
      await p.click('#se-inv-selmode');
      for (const id of ['103', '104']) await p.locator(`.itemHolder:has([id$="_${id}"]) .se-select-checkbox`).check();
      await p.click('#se-inv-desk');
      await p.waitForFunction(() => { const r = [...document.querySelectorAll('.se-desk-row')]; return r.length === 2 && r.every((x) => !/…/.test(x.querySelector('.se-desk-market').textContent)); }, null, { timeout: 40000 });
      await check('sell desk', '#se-desk');
      await p.goto('https://steamcommunity.com/tradeoffer/123/');
      await p.waitForSelector('.se-hold-overlay');
      await p.waitForTimeout(3500);
      await check('trade', '#se-trade-summary');
      await p.goto('https://steamcommunity.com/id/demo/games');
      await p.click('#se-library-insights-btn');
      await p.waitForSelector('.se-lib-mark');
      await check('backlog board', '#se-library-insights');
      await p.goto('https://steamcommunity.com/market/');
      await p.waitForSelector('#se-ledger');
      await check('market ledger', '#se-ledger');
      await p.goto(`chrome-extension://${b.id}/src/options/options.html`);
      await p.waitForTimeout(600);
      await check('options', 'body');
      await p.close();
    }
    await b.close(); s.stop();
  }
  console.log(`\n${n - failed}/${n} layouts fine.`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
