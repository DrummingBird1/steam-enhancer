#!/usr/bin/env node
// The main flows in a real Firefox, driven over WebDriver BiDi (no extra packages), against the same local stand-in
// for Steam as run.js. Usage: node scripts/e2e/firefox.js <firefox executable> <unpacked Firefox package> [older unpacked package]
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { start } = require('./server');
const { ITEMS } = require('./pages');

const [exe, ext, oldExt] = process.argv.slice(2);
const ID = 'steam-enhancer@drummingbird1.github.io', UUID = '5e000000-0000-4000-8000-0000000000e2';
const INV = 'https://steamcommunity.com/id/demo/inventory/', TRADE = 'https://steamcommunity.com/tradeoffer/123/';
const APP = 'https://store.steampowered.com/app/900010/', WISH = 'https://store.steampowered.com/wishlist/profiles/76561190000000001/';
const CASE = 'Demo Supply Case';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function firefox(port) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'se-e2e-ff-'));
  const prefs = {
    'network.proxy.type': 1, 'network.proxy.http': '127.0.0.1', 'network.proxy.http_port': port, 'network.proxy.ssl': '127.0.0.1', 'network.proxy.ssl_port': port,
    'network.proxy.no_proxies_on': '', 'extensions.webextensions.uuids': JSON.stringify({ [ID]: UUID }), 'intl.locale.requested': 'en-US',
    'extensions.background.idle.timeout': 3000, 'app.update.enabled': false, 'browser.shell.checkDefaultBrowser': false, 'datareporting.policy.dataSubmissionEnabled': false
  };
  fs.writeFileSync(path.join(profile, 'user.js'), Object.entries(prefs).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));
  const child = spawn(exe, ['--headless', '--remote-debugging-port=0', '--remote-allow-system-access', '--profile', profile, '--no-remote', 'about:blank']);
  const url = await new Promise((res, rej) => {
    let out = '';
    const on = (d) => { out += d; const m = out.match(/WebDriver BiDi listening on (ws:\/\/\S+)/); if (m) res(m[1]); };
    child.stdout.on('data', on); child.stderr.on('data', on);
    setTimeout(() => rej(new Error('Firefox did not start')), 30000);
  });
  const ws = new WebSocket(`${url}/session`);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('no BiDi connection')); });
  let n = 0;
  const open = new Map(), logs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = open.get(d.id); open.delete(d.id); if (d.type === 'error') w.rej(new Error(`${d.error}: ${d.message}`)); else w.res(d.result); }
    else if (d.method === 'log.entryAdded' && d.params.level === 'error') logs.push(d.params.text);
  };
  const cmd = (method, params = {}) => new Promise((res, rej) => { open.set(++n, { res, rej }); ws.send(JSON.stringify({ id: n, method, params })); setTimeout(() => rej(new Error(`no answer to ${method}`)), 90000).unref(); });
  const ses = await cmd('session.new', { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  await cmd('session.subscribe', { events: ['log.entryAdded'] });
  return { cmd, logs, version: ses.capabilities.browserVersion,
    async close() { await cmd('browser.close').catch(() => {}); ws.close(); await wait(1500); child.kill(); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {} } };
}

(async () => {
  const s = await start();
  const f = await firefox(s.port);
  console.log(`Firefox ${f.version}`);
  let passed = 0, failed = 0;
  await wait(3000);
  const { context } = (await f.cmd('browsingContext.getTree')).contexts[0];
  const answer = (r) => {
    if (r.type === 'exception') throw new Error(r.exceptionDetails.text);
    return r.result.value === undefined ? undefined : JSON.parse(r.result.value);
  };
  const js = async (expression) => answer(await f.cmd('script.evaluate', { expression: `(async () => JSON.stringify(await (${expression})))()`, target: { context }, awaitPromise: true, userActivation: true }));
  // Runs a function written here; values go along as data, never as part of the code.
  const call = async (functionDeclaration, value) => answer(await f.cmd('script.callFunction', { functionDeclaration, arguments: [{ type: 'string', value: JSON.stringify(value) }], target: { context }, awaitPromise: true, userActivation: true }));
  const go = (url) => f.cmd('browsingContext.navigate', { context, url, wait: 'complete' });
  const until = async (what, expression, ms = 20000) => {
    for (const end = Date.now() + ms; Date.now() < end;) { if (await js(`!!(${expression})`)) return; await wait(100); }
    throw new Error(`waited ${ms} ms for: ${what}`);
  };
  const text = (q) => call("(q) => JSON.stringify(document.querySelector(JSON.parse(q))?.innerText ?? '')", q);
  const key = (value, down, up) => f.cmd('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [...(down ? [{ type: 'keyDown', value }] : []), ...(up ? [{ type: 'keyUp', value }] : [])] }] });
  // Storage is reachable only from the extension's own pages.
  const inExt = async (expression, page = 'options/options.html') => {
    // Opening it needs --remote-allow-system-access, and Firefox doesn't report it as loaded: look instead.
    await f.cmd('browsingContext.navigate', { context, url: `moz-extension://${UUID}/src/${page}`, wait: 'none' });
    for (let i = 0; i < 50; i++) { if (await js("location.protocol === 'moz-extension:' && document.readyState === 'complete'").catch(() => false)) break; await wait(100); }
    return js(expression);
  };
  async function t(name, fn) {
    s.reset();
    try { await fn(); passed++; console.log(`  OK  ${name}`); }
    catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 5).join('\n      ')}`); }
    assert.strictEqual(s.posts('/market/sellitem').length, 0, 'the extension tried to list an item');
  }
  const install = (dir) => f.cmd('webExtension.install', { extensionData: { type: 'path', path: path.resolve(dir) } });

  if (oldExt) {
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'storage-1.6.1.json'), 'utf8'));
    await install(oldExt);
    await wait(1500);
    await inExt('1');
    await call('async (d) => { const { sync, local } = JSON.parse(d); await browser.storage.sync.set(sync); await browser.storage.local.set(local); return "1"; }', { sync: data.sync, local: data.local });
    await go('about:blank');
    await install(ext);
    await wait(3000);
    await t('update from the older version: settings, keys and targets', async () => {
      const o = await inExt('Promise.all([browser.storage.sync.get(null), browser.storage.local.get(null), browser.runtime.getManifest().version])');
      // The synced copy stays for computers that have not updated yet (see src/lib/migrate.js).
      assert.strictEqual(o[0].se_settings_v1.itadApiKey, data.sync.se_settings_v1.itadApiKey);
      assert.strictEqual(o[1].se_settings_local_v1.itadApiKey, data.sync.se_settings_v1.itadApiKey);
      assert.strictEqual(o[1].se_wishlist_targets['620'].amount, 9.99);
      assert.deepStrictEqual(o[1].se_notes_v1, data.local.se_notes_v1);
      assert.strictEqual(o[1].se_update_summary.open, true);
      assert.strictEqual(o[1].se_update_summary.from, '1.6.1');
      // A what's-new tab was opened by the update.
      const urls = JSON.stringify((await f.cmd('browsingContext.getTree')).contexts.map((c) => c.url));
      assert.ok(/\/src\/whatsnew\/whatsnew\.html\?from=1\.6\.1/.test(urls), urls);
    });
    await inExt('browser.storage.sync.clear().then(() => browser.storage.local.clear()).then(() => 1)');
  } else { await install(ext); await wait(2000); }
  await inExt('browser.storage.local.set({ se_show_onboarding: false, se_show_changelog: false }).then(() => 1)');

  const desk = async (id) => {
    await go(INV);
    await until('inventory toolbar', "document.querySelector('#se-inv-toolbar')");
    await js("document.querySelector('#se-inv-selmode').click()");
    await until('checkboxes', `document.querySelector('.itemHolder:has([id$="_${id}"]) .se-select-checkbox')`);
    await js(`document.querySelector('.itemHolder:has([id$="_${id}"]) .se-select-checkbox').click()`);
    await js("document.querySelector('#se-inv-desk').click()");
    await until('a desk row with its price', "document.querySelector('.se-desk-row') && !/…/.test(document.querySelector('.se-desk-row').textContent)", 40000);
  };
  await t('an untouched inventory asks Steam for no prices', async () => {
    await go(INV);
    await until('inventory toolbar', "document.querySelector('#se-inv-toolbar')");
    await wait(5000);
    assert.strictEqual(s.log.filter((e) => /priceoverview|orderbook/.test(e.path)).length, 0);
  });
  await t('sell desk: quantity 1 of 50, what you receive, and no price means no amount', async () => {
    s.state.prices[CASE] = { low: 115, median: 115 };
    await desk('103');
    assert.match(await text('.se-desk-row'), /50 in this stack/);
    assert.match(await text('.se-desk-get'), /\$1\.00$/);
    await desk('104');
    assert.match(await text('.se-desk-row'), /No price, so nothing is calculated/);
  });
  await t('after the background page went to sleep a refresh still works', async () => {
    s.state.prices[CASE] = { low: 115, median: 115 };
    await desk('103');
    await wait(7000); // idle timeout is 3 s in this profile
    s.state.prices[CASE] = { low: 230, median: 230 };
    await js("[...document.querySelectorAll('.se-desk-row button')].find((b) => /Refresh price/.test(b.textContent + b.title + b.getAttribute('aria-label'))).click()");
    await until('the new price', "/2\\.30/.test(document.querySelector('.se-desk-market').textContent)", 30000);
  });
  await t('trade offer: a swapped copy is announced and locks the button, and holding unlocks it only on release', async () => {
    s.state.trade = { mine: [ITEMS[3]], theirs: [ITEMS[0]] };
    await go(TRADE);
    await until('hold button', "document.querySelector('.se-hold-overlay')");
    await js("document.querySelector('.se-hold-overlay').focus()");
    await key('\uE007', true, false);
    await until('"now let go"', "/Now let go/.test(document.querySelector('.se-hold').textContent)", 5000);
    assert.ok(await js("document.querySelector('#trade_confirmbtn').inert"));
    await key('\uE007', false, true);
    await until('unlocked', "!document.querySelector('#trade_confirmbtn').inert", 2000);
    await js("(() => { const n = document.querySelector('#their_slots .item'); n.id = 'item730_2_102'; n.rgItem.id = '102'; })()");
    await until('the change', "/different copy/.test(document.querySelector('#se-trade-changes').textContent)", 3000);
    assert.ok(await js("document.querySelector('#trade_confirmbtn').inert"));
    assert.strictEqual(await js('window.confirmed || 0'), 0);
  });
  await t('game page and wishlist with a key', async () => {
    await inExt("browser.storage.local.set({ se_settings_local_v1: { itadApiKey: 'e2e' } }).then(() => browser.storage.sync.set({ se_settings_v1: { showRegionalPricing: true } })).then(() => 1)");
    await go(APP);
    await until('price chart', "document.querySelector('#se-panel svg')");
    await until('regional prices', "document.querySelector('.se-region-table')", 60000);
    await go(WISH);
    await until('wishlist lows', "document.querySelector('.se-wl-credit')", 30000);
    assert.strictEqual(await js("document.querySelectorAll('.se-wl-table tr').length"), 8);
  });
  await t('popup and options open, and access to Steam is there', async () => {
    assert.strictEqual(await inExt("new Promise((r) => setTimeout(() => r(document.querySelector('#access').hidden), 500))", 'popup/popup.html'), true);
    assert.ok(await inExt("document.querySelectorAll('input').length > 20"));
  });

  const ours = f.logs.filter((l) => /SE\]|moz-extension/.test(l));
  console.log(`\nerrors from the extension: ${ours.length ? ours.join(' | ') : 'none'}\n${passed}/${passed + failed} Firefox tests passed.`);
  await f.close();
  s.stop();
  process.exit(failed || ours.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
