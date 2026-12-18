#!/usr/bin/env node
// Updates an installed older version to this one in a real browser profile, with data that version could have written
// (tests/fixtures). Usage: SE_PLAYWRIGHT=<folder with playwright-core> node tests/e2e/upgrade.js [git ref of the old version]
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { start } = require('./server');
const { chromium } = require('./browser');

const root = path.join(__dirname, '..', '..');
const PATHS = ['manifest.json', 'src', 'icons', '_locales'];
const current = path.join(root, 'extension');
const ref = process.argv[2] || 'v1.6.0';
// Versions up to 2.0.0 kept the extension at the repo root; later ones keep it in extension/.
const old = (() => { try { execFileSync('git', ['cat-file', '-e', `${ref}:extension/manifest.json`], { cwd: root, stdio: 'ignore' }); return 'extension/'; } catch { return ''; } })();
const version = JSON.parse(execFileSync('git', ['show', `${ref}:${old}manifest.json`], { cwd: root, encoding: 'utf8' })).version;
const fixture = path.join(root, 'tests', 'fixtures', `storage-${version}.json`);
const data = JSON.parse(fs.readFileSync(fs.existsSync(fixture) ? fixture : path.join(root, 'tests', 'fixtures', 'storage-1.6.1.json'), 'utf8'));

(async () => {
  const s = await start();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'se-e2e-up-'));
  const ext = path.join(tmp, 'ext'), profile = path.join(tmp, 'profile'); // same folder for both versions: same extension id
  fs.mkdirSync(ext);
  for (const f of execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', ...PATHS.map((p) => old + p)], { cwd: root, encoding: 'utf8' }).trim().split('\n')) {
    const to = path.join(ext, f.slice(old.length));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, execFileSync('git', ['show', `${ref}:${f}`], { cwd: root, maxBuffer: 1 << 26 }));
  }
  const launch = () => chromium(ext, s.port, { profile, channel: process.env.SE_CHANNEL });
  // Through the options page (the popup marks alerts as read), because a reload replaces the worker.
  const read = async (b) => {
    const p = await b.ctx.newPage();
    await p.goto(`chrome-extension://${b.id}/src/options/options.html`);
    const r = await p.evaluate(async () => ({ sync: await chrome.storage.sync.get(null), local: await chrome.storage.local.get(null), v: chrome.runtime.getManifest().version }));
    await p.close();
    return r;
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let b = null;
  try {
    b = await launch();
    await wait(1500);
    await b.worker.evaluate(async (d) => { await chrome.storage.sync.set(d.sync); await chrome.storage.local.set({ ...d.local, se_show_onboarding: false, se_show_changelog: false }); }, data);
    assert.strictEqual((await read(b)).v, version);

    // New files, then a reload from inside: the browser treats it as an update (a restart would keep the old worker).
    for (const p of PATHS) { fs.renameSync(path.join(ext, p), path.join(tmp, `old-${p}`)); fs.cpSync(path.join(current, p), path.join(ext, p), { recursive: true }); }
    const x = await b.ctx.newPage();
    await x.goto('chrome://extensions');
    await x.evaluate((id) => {
      // Developer mode, in this throwaway profile: without it the reload switches an unpacked extension off.
      chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true });
      setTimeout(() => chrome.developerPrivate.reload(id, { failQuietly: true }, () => {}), 300);
    }, b.id);
    await wait(2500);
    const one = await read(b);
    const keys = data.sync.se_settings_v1;
    assert.notStrictEqual(one.v, version);
    assert.ok(!('customCss' in one.sync.se_settings_v1), 'customCss is still synced');
    // A key 1.x synced keeps its synced copy, so a second computer that has not updated yet keeps working.
    for (const k of ['itadApiKey', 'steamWebApiKey']) assert.strictEqual(one.sync.se_settings_v1[k], keys[k], `${k} left sync`);
    for (const k of ['itadApiKey', 'steamWebApiKey']) if (keys[k]) assert.strictEqual(one.local.se_settings_local_v1[k], keys[k]);
    for (const [k, v] of Object.entries(keys)) if (!/ApiKey|customCss/.test(k)) assert.deepStrictEqual(one.sync.se_settings_v1[k], v, k);
    for (const [k, v] of Object.entries(data.local)) if (!/targets|settings_local|se_collections/.test(k)) assert.deepStrictEqual(one.local[k], v, k);
    for (const [id, v] of Object.entries(data.local.se_wishlist_targets || {})) assert.strictEqual(one.local.se_wishlist_targets[id].amount, v);
    if (data.local.se_wishlist_targets) assert.deepStrictEqual(one.local.se_before_2_0.targets, data.local.se_wishlist_targets);
    assert.strictEqual(one.local.se_schema, 2);
    console.log(`  OK  ${version} to ${one.v}: settings, keys, targets and everything else are still there`);

    // The rule for every extension: a what's-new tab on each update, a summary in the popup, four links.
    const tab = b.ctx.pages().find((x) => x.url().includes('/src/whatsnew/whatsnew.html'));
    assert.ok(tab, `no what's-new tab: ${b.ctx.pages().map((x) => x.url()).join(' ')}`);
    assert.ok(tab.url().endsWith(`from=${encodeURIComponent(version)}`), tab.url());
    await tab.waitForSelector('#new li');
    assert.ok((await tab.locator('h1').innerText()).includes(one.v));
    assert.strictEqual(one.local.se_update_summary.open, true);
    const pop = await b.ctx.newPage();
    await pop.goto(`chrome-extension://${b.id}/src/popup/popup.html`);
    await pop.locator('#update').waitFor({ state: 'visible', timeout: 3000 });
    const hrefs = await pop.$$eval('a[href]', (as) => as.map((a) => a.href));
    for (const u of ['solvaris-website.pages.dev', 'ko-fi.com', 'buymeacoffee.com', 'patreon.com']) assert.ok(hrefs.some((h) => h.includes(u)), u);
    await pop.close();
    const p = await b.ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('https://store.steampowered.com/app/900010/');
    await p.waitForSelector('#se-panel');
    assert.strictEqual(await p.locator('#se-changelog-modal').count(), 0);
    console.log('  OK  a what\'s-new tab opens, the popup shows the summary and the links, and the game page works');

    // A reload of the same version (what a developer does) is no update: no tab, the summary stays as it was.
    for (const pg of b.ctx.pages()) if (pg.url().includes('/src/whatsnew/')) await pg.close();
    const o = await b.ctx.newPage();
    await o.goto(`chrome-extension://${b.id}/src/options/options.html`);
    await o.evaluate(() => chrome.storage.local.set({ se_update_summary: { version: chrome.runtime.getManifest().version, from: 'x', open: false } }));
    await o.close();
    await x.evaluate((id) => chrome.developerPrivate.reload(id, { failQuietly: true }, () => {}), b.id);
    await wait(2500);
    assert.ok(!b.ctx.pages().some((pg) => pg.url().includes('/src/whatsnew/')), 'a reload of the same version opened a what\'s-new tab');
    assert.strictEqual((await read(b)).local.se_update_summary.open, false);
    console.log('  OK  a reload of the same version opens nothing');
    const before = (await read(b)).local;
    await b.close();

    b = await launch();
    await wait(2000);
    const p2 = await b.ctx.newPage();
    await p2.goto('https://store.steampowered.com/app/900010/');
    await p2.waitForSelector('#se-panel');
    const two = (await read(b)).local;
    for (const k of ['se_wishlist_targets', 'se_settings_local_v1', 'se_before_2_0', 'se_notes_v1']) assert.deepStrictEqual(two[k], before[k], k);
    assert.ok(!two.se_show_changelog);
    assert.ok(!b.ctx.pages().some((x) => x.url().includes('/src/whatsnew/')), `a what's-new tab opened again without an update: ${b.ctx.pages().map((x) => x.url()).join(' ')}`);
    assert.deepStrictEqual(errors, []);
    console.log('  OK  another start changes nothing');
    await b.close();
    b = null;
  } finally {
    await b?.close().catch(() => {});
    s.stop();
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { console.log(`      (left behind: ${tmp})`); }
  }
  process.exit(0);
})().catch((e) => { console.error('FAIL ', e.message || e); process.exit(1); });
