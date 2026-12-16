#!/usr/bin/env node
// Updates an installed older version to this one in a real browser profile, with data that version could have written
// (scripts/fixtures). Usage: SE_PLAYWRIGHT=<folder with playwright-core> node scripts/e2e/upgrade.js [git ref of the old version]
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { start } = require('./server');
const { chromium } = require('./browser');

const root = path.join(__dirname, '..', '..');
const PATHS = ['manifest.json', 'src', 'icons', '_locales'];
const ref = process.argv[2] || 'v1.6.0';
const version = JSON.parse(execFileSync('git', ['show', `${ref}:manifest.json`], { cwd: root, encoding: 'utf8' })).version;
const fixture = path.join(root, 'scripts', 'fixtures', `storage-${version}.json`);
const data = JSON.parse(fs.readFileSync(fs.existsSync(fixture) ? fixture : path.join(root, 'scripts', 'fixtures', 'storage-1.6.1.json'), 'utf8'));

(async () => {
  const s = await start();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'se-e2e-up-'));
  const ext = path.join(tmp, 'ext'), profile = path.join(tmp, 'profile'); // same folder for both versions: same extension id
  fs.mkdirSync(ext);
  for (const f of execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', ...PATHS], { cwd: root, encoding: 'utf8' }).trim().split('\n')) {
    fs.mkdirSync(path.dirname(path.join(ext, f)), { recursive: true });
    fs.writeFileSync(path.join(ext, f), execFileSync('git', ['show', `${ref}:${f}`], { cwd: root, maxBuffer: 1 << 26 }));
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
    for (const p of PATHS) { fs.renameSync(path.join(ext, p), path.join(tmp, `old-${p}`)); fs.cpSync(path.join(root, p), path.join(ext, p), { recursive: true }); }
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
    for (const k of ['itadApiKey', 'steamWebApiKey', 'customCss']) assert.ok(!(k in one.sync.se_settings_v1), `${k} is still synced`);
    for (const k of ['itadApiKey', 'steamWebApiKey']) if (keys[k]) assert.strictEqual(one.local.se_settings_local_v1[k], keys[k]);
    for (const [k, v] of Object.entries(keys)) if (!/ApiKey|customCss/.test(k)) assert.deepStrictEqual(one.sync.se_settings_v1[k], v, k);
    for (const [k, v] of Object.entries(data.local)) if (!/targets|settings_local|se_collections/.test(k)) assert.deepStrictEqual(one.local[k], v, k);
    for (const [id, v] of Object.entries(data.local.se_wishlist_targets || {})) assert.strictEqual(one.local.se_wishlist_targets[id].amount, v);
    if (data.local.se_wishlist_targets) assert.deepStrictEqual(one.local.se_before_2_0.targets, data.local.se_wishlist_targets);
    assert.strictEqual(one.local.se_schema, 2);
    console.log(`  OK  ${version} to ${one.v}: settings, keys, targets and everything else are still there`);

    const p = await b.ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('https://store.steampowered.com/app/900010/');
    await p.waitForSelector('#se-changelog-modal', { timeout: 15000 });
    assert.match(await p.locator('#se-changelog-modal').innerText(), new RegExp(one.v.replace(/\./g, '\\.')));
    await p.keyboard.press('Escape');
    assert.strictEqual(await p.locator('#se-changelog-modal').count(), 0);
    await p.waitForSelector('#se-panel');
    console.log('  OK  "what\'s new" appears once and the game page works');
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
