#!/usr/bin/env node
// Builds the website into a temporary folder and checks it: every language has its pages, internal links and
// pictures resolve, the privacy and changelog pages carry their sources in full, and nothing loads from
// another site (no scripts, no external styles, fonts or images). No network, no dependencies.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { build, markdown, LANGS } = require('../scripts/build-site.js');

const root = path.join(__dirname, '..');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'se-site-'));
let failed = 0, passed = 0;
const check = (ok, what) => { if (ok) passed++; else { failed++; console.error(`FAIL  ${what}`); } };

try {
  build(out);
  const pages = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(p); } };
  walk(out);

  const sources = {
    privacy: markdown(fs.readFileSync(path.join(root, 'store-assets', 'privacy-policy.md'), 'utf8')),
    changelog: markdown(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')),
  };
  for (const lang of LANGS) {
    const dir = lang === 'en' ? out : path.join(out, lang);
    for (const name of ['index.html', 'privacy.html', 'changelog.html']) {
      const file = path.join(dir, name);
      check(fs.existsSync(file), `${lang}/${name} exists`);
      if (!fs.existsSync(file)) continue;
      const html = fs.readFileSync(file, 'utf8');
      check(html.includes(`<html lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}">`), `${lang}/${name}: lang and direction`);
      const kind = name.replace('.html', '');
      if (sources[kind]) check(html.includes(sources[kind]), `${lang}/${name} carries the whole of its source`);
    }
  }
  const versions = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').match(/^## \[[^\]]+\]/gm) || [];
  check(versions.length > 5, 'changelog has versions');
  const log = fs.readFileSync(path.join(out, 'changelog.html'), 'utf8');
  for (const v of versions) check(log.includes(`<h2>${v.slice(3)}`), `changelog page has ${v}`);

  for (const p of pages) {
    const rel = path.relative(out, p).replace(/\\/g, '/');
    const html = fs.readFileSync(p, 'utf8');
    check(!/\{\{\w/.test(html), `${rel}: no unfilled placeholder`);
    check(!/<script\b/i.test(html), `${rel}: no script`);
    check(/http-equiv="Content-Security-Policy" content="default-src 'none'/.test(html), `${rel}: strict CSP`);
    check(/<main id="main">/.test(html) && /<h1[\s>]/.test(html), `${rel}: main landmark and a heading`);
    for (const m of html.matchAll(/<img\b[^>]*>/g)) check(/\balt="/.test(m[0]), `${rel}: picture has alt text ${m[0].slice(0, 60)}`);
    // Things the browser loads by itself must come from this site.
    for (const m of html.matchAll(/<(img|link|source|iframe|video|audio)\b[^>]*\b(src|href)="([^"]+)"/g)) {
      const [, tag, , url] = m;
      if (tag === 'link' && /rel="alternate"/.test(m[0])) continue;
      check(!/^(https?:)?\/\//.test(url), `${rel}: ${tag} loads from another site: ${url}`);
    }
    // Every relative link and picture resolves to a built file.
    for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const url = m[1];
      if (/^(https?:|mailto:|#)/.test(url)) continue;
      const target = path.join(path.dirname(p), url.split('#')[0]);
      check(fs.existsSync(target), `${rel}: link resolves: ${url}`);
    }
  }
  const css = fs.readFileSync(path.join(out, 'style.css'), 'utf8');
  check(!/@import|url\(\s*['"]?(https?:)?\/\//.test(css), 'style.css loads nothing from another site');
  check(!fs.readdirSync(path.join(root, 'site'), { recursive: true }).some((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)), 'no store picture is copied into site/');
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}

if (failed) { console.error(`${failed} failed, ${passed} passed.`); process.exit(1); }
console.log(`${passed}/${passed} site checks passed.`);
