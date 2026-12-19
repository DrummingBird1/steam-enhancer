#!/usr/bin/env node
// Builds the store uploads in dist/ from one commit, one folder per browser:
//   dist/chrome/steam-enhancer-chrome-v<version>.zip     Chrome Web Store
//   dist/firefox/steam-enhancer-firefox-v<version>.zip   Firefox Add-ons (AMO)
//   dist/edge/steam-enhancer-edge-v<version>.zip         Edge Add-ons (same content as Chrome)
//   dist/<browser>/SHA256SUMS                             checksum of the package next to it
// dist/ holds nothing else: store pictures and texts live in store-assets/.
// Not loaded by the extension. No dependencies (uses git).
//
//   node scripts/package.js                       all three, from the current commit (HEAD)
//   node scripts/package.js --target firefox      one of them (--firefox is short for this)
//   node scripts/package.js v1.5.0                package a tag (what was actually released)
//
// Every package holds only manifest.json, src/, icons/, _locales/ (from extension/) and LICENSE, taken from git as
// committed (LF line endings, fixed timestamps), so the same commit always gives the same bytes and SHA-256. Tags
// from before extension/ existed (2.0.0 and older) are read from the repo root; the ZIP's layout is the same. Packaging
// HEAD refuses when those paths have uncommitted changes. Older ZIPs in dist/ (and a same-named ZIP whose bytes
// differ) move to archive/<version>/ in the project root (git-ignored; the main checkout's root, also when run
// from a worktree) and are never overwritten there, so dist/ holds only the latest version.
//
// The Firefox manifest differs only here: background.service_worker becomes an event page
// (background.scripts), browser_specific_settings.gecko gets the add-on id and strict_min_version, and
// minimum_chrome_version (Chrome only) is dropped. They are separate packages because Chrome before 121
// refuses a manifest that has background.scripts.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const EXT = ['manifest.json', 'src', 'icons', '_locales']; // under extension/ (at the root in tags before it)

const ALLOWED = /^(manifest\.json|LICENSE|src\/[\w./-]+\.(js|css|html)|icons\/[\w.-]+\.png|_locales\/\w+\/messages\.json)$/;
const TARGETS = ['chrome', 'firefox', 'edge'];
const args = process.argv.slice(2);
const ti = args.indexOf('--target');
const only = args.includes('--firefox') ? 'firefox' : ti >= 0 ? args[ti + 1] : null;
if (only && !TARGETS.includes(only)) { console.error(`--target must be one of: ${TARGETS.join(', ')}`); process.exit(1); }
const GECKO_ID = 'steam-enhancer@drummingbird1.github.io'; // the live AMO listing's id: never change it
const GECKO_MIN_VERSION = '140.0'; // data_collection_permissions needs Firefox 140 ("world": "MAIN" needs 128)
const GECKO_DATA_COLLECTION = { required: ['browsingActivity'] };

function firefoxManifest(m) {
  const f = structuredClone(m);
  delete f.minimum_chrome_version;
  if (f.background && f.background.service_worker) {
    f.background = {
      scripts: [f.background.service_worker],
      ...(f.background.type ? { type: f.background.type } : {}),
    };
  }
  for (const key of ['permissions', 'optional_permissions']) {
    if (f[key]) {
      f[key] = f[key].filter((p) => p !== 'favicon'); // Chrome-only permission
      if (!f[key].length) delete f[key];
    }
  }
  for (const war of f.web_accessible_resources || []) delete war.use_dynamic_url; // Chrome-only key
  f.browser_specific_settings = {
    gecko: { id: GECKO_ID, strict_min_version: GECKO_MIN_VERSION, data_collection_permissions: GECKO_DATA_COLLECTION },
  };
  return f;
}

// Minimal zip writer (deflate) for the Firefox package, where git archive can't rewrite a file.
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01, fixed so rebuilding gives the same bytes
function makeZip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // flags: UTF-8 names
    local.writeUInt16LE(8, 8); // method: deflate
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    parts.push(local, nameBuf, comp);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4); // version made by
    cd.writeUInt16LE(20, 6); // version needed
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt16LE(DOS_TIME, 12);
    cd.writeUInt16LE(DOS_DATE, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cdBuf, end]);
}

const ref = args.find((a, i) => !a.startsWith('--') && i !== (ti >= 0 ? ti + 1 : -1)) || 'HEAD';
const has = (r, f) => { try { git('cat-file', '-e', `${r}:${f}`); return true; } catch { return false; } };
const prefix = has(ref, 'extension/manifest.json') ? 'extension/' : '';
const PATHS = [...EXT.map((p) => prefix + p), 'LICENSE'];
if (ref === 'HEAD') {
  const dirty = git('status', '--porcelain', '--', ...PATHS);
  if (dirty) {
    console.error('Uncommitted changes in packaged files — commit them first:\n' + dirty);
    process.exit(1);
  }
}

const manifest = JSON.parse(git('show', `${ref}:${prefix}manifest.json`));
const version = manifest.version;
if (ref !== 'HEAD' && ref.replace(/^v/, '') !== version) {
  console.error(`Tag ${ref} has manifest version ${version} — they should match.`);
  process.exit(1);
}

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
// The project root is the main checkout's, also from a worktree: one archive per project.
const projectRoot = path.dirname(path.resolve(root, git('rev-parse', '--git-common-dir').trim()));
const archiveOf = (f) => path.join(projectRoot, 'archive', (f.match(/-v(\d+\.\d+\.\d+[^/]*?)\.zip$/) || [, 'unknown'])[1]);

const tracked = git('ls-tree', '-r', '-z', '--name-only', ref, '--', ...PATHS).split('\0').filter(Boolean);
const inZip = (f) => (prefix && f.startsWith(prefix) ? f.slice(prefix.length) : f); // extension/src/x.js -> src/x.js
const files = tracked.map(inZip);
const odd = files.filter((f) => !ALLOWED.test(f));
if (odd.length) { console.error('Files that do not belong in a package:\n' + odd.join('\n')); process.exit(1); }
const blobs = new Map(tracked.map((f) => [inZip(f), execFileSync('git', ['show', `${ref}:${f}`], { cwd: root, maxBuffer: 64 * 1024 * 1024 })]));
const from = ref === 'HEAD' ? git('rev-parse', '--short', 'HEAD') : ref;

const wanted = only ? [only] : TARGETS;
const current = new Set(TARGETS.map((t) => `steam-enhancer-${t}-v${version}.zip`));
const toArchive = (file) => {
  const f = path.basename(file);
  const archive = archiveOf(f);
  fs.mkdirSync(archive, { recursive: true });
  let to = path.join(archive, f);
  for (let n = 1; fs.existsSync(to); n++) to = path.join(archive, f.replace(/\.zip$/, `-${n}.zip`));
  fs.renameSync(file, to);
  console.log(`moved ${path.relative(dist, file).replace(/\\/g, '/')} to ${path.relative(projectRoot, archive)}/`);
};
// Old ZIPs: the flat dist/ of earlier versions, and older versions in the browser folders.
for (const dir of [dist, ...TARGETS.map((t) => path.join(dist, t))]) {
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^steam-enhancer-.*\.zip$/.test(f) || (dir !== dist && current.has(f))) continue;
    toArchive(path.join(dir, f));
  }
}
for (const target of wanted) {
  const name = `steam-enhancer-${target}-v${version}.zip`;
  const zip = makeZip([...blobs].map(([f, data]) => ({
    name: f,
    data: f === 'manifest.json' && target === 'firefox'
      ? Buffer.from(JSON.stringify(firefoxManifest(manifest), null, 2) + '\n', 'utf8')
      : data
  })));
  const dir = path.join(dist, target);
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, name);
  if (fs.existsSync(out) && !fs.readFileSync(out).equals(zip)) toArchive(out);
  fs.writeFileSync(out, zip);
  const sha = crypto.createHash('sha256').update(zip).digest('hex');
  console.log(`wrote dist/${target}/${name} (${Math.round(zip.length / 1024)} KB, ${files.length} files, from ${from})\n  SHA-256 ${sha}`);
}
// The checksum sits next to its package: one SHA256SUMS per browser folder (also those not rebuilt by
// --target), in `sha256sum -c` format. An older dist/SHA256SUMS at the top moves to the archive.
const oldSums = path.join(dist, 'SHA256SUMS');
if (fs.existsSync(oldSums)) {
  const archive = path.join(projectRoot, 'archive', version);
  fs.mkdirSync(archive, { recursive: true });
  let to = path.join(archive, 'dist-SHA256SUMS');
  for (let n = 1; fs.existsSync(to); n++) to = path.join(archive, `dist-SHA256SUMS-${n}`);
  fs.renameSync(oldSums, to);
  console.log(`moved dist/SHA256SUMS to ${path.relative(projectRoot, to).replace(/\\/g, '/')}`);
}
for (const t of TARGETS) {
  const dir = path.join(dist, t);
  if (!fs.existsSync(dir)) continue;
  const sums = fs.readdirSync(dir).filter((f) => f.endsWith('.zip')).sort().map((f) =>
    `${crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')}  ${f}`);
  if (!sums.length) continue;
  fs.writeFileSync(path.join(dir, 'SHA256SUMS'), sums.join('\n') + '\n');
  console.log(`wrote dist/${t}/SHA256SUMS`);
}
