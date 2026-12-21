#!/usr/bin/env node
// Builds the Steam Enhancer website from site/ into .artifacts/site-dist/ (or the folder given as the first argument).
// site/ holds the layout, the strings and each language's home page; the privacy and changelog pages are made
// here from store-assets/privacy-policy.md and CHANGELOG.md, and the pictures are copied from store-assets/,
// so no store image is kept twice in git. No dependencies (Node 18+). English at the root, Hebrew in he/.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'site');
const LANGS = ['en', 'he'];
const SHOTS = ['promo-marquee-1400x560.png', 'screenshot-1-store-page.png', 'screenshot-2-wishlist.png', 'screenshot-3-sell-desk.png',
  'screenshot-4-trade-offer.png', 'screenshot-5-options.png'];
const REPO = 'https://github.com/DrummingBird1/steam-enhancer/blob/main/';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Markdown, as much of it as the privacy policy and the changelog use: headings, paragraphs, lists (lines that
// continue indented), tables, `code`, **bold**, _italic_ and [links](url). Relative links point to the repository.
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${/^https?:/.test(u) ? u : REPO + u.replace(/^\.?\//, '')}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:]|$)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}
function markdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|\s*$/g, '').split('|').map((c) => c.trim());
      const body = rows.slice(2).map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('\n');
      out.push(`<div class="table"><table>\n<thead><tr>${cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>\n<tbody>\n${body}\n</tbody></table></div>`);
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items = [];
      while (i < lines.length && (/^[-*] /.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (/^[-*] /.test(lines[i])) items.push(lines[i].slice(2).trim());
        else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push(`<ul>\n${items.map((t) => `<li>${inline(t)}</li>`).join('\n')}\n</ul>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\||[-*] )/.test(lines[i])) para.push(lines[i++].trim());
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

function page(lang, file, main, meta, strings) {
  const t = strings[lang];
  const other = LANGS.find((l) => l !== lang);
  const depth = lang === 'en' ? '' : '../';
  const here = '';
  const name = path.basename(file);
  const otherHref = lang === 'en' ? `he/${name}` : `../${name}`;
  const vars = {
    lang, dir: t.dir, title: esc(meta.title), description: esc(meta.description), main,
    root: depth, here, home: 'index.html', self: name, other: otherHref, other_lang: other,
    current_index: name === 'index.html' ? ' aria-current="page"' : '',
    current_changelog: name === 'changelog.html' ? ' aria-current="page"' : '',
    current_privacy: name === 'privacy.html' ? ' aria-current="page"' : '',
  };
  return fs.readFileSync(path.join(src, '_layout.html'), 'utf8')
    .replace(/\{\{t\.(\w+)\}\}/g, (_, k) => (k === 'other_name' ? strings[other].name : esc(t[k] ?? '')))
    .replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
}

// title and description come from the two comment lines at the top of a page in site/.
function readPage(file) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const meta = {};
  const main = raw.replace(/^<!-- (title|description): (.*?) -->\n/gm, (_, k, v) => { meta[k] = v; return ''; });
  return { meta, main: main.trim() };
}

function docPage(lang, strings, kind, mdFile) {
  const t = strings[lang];
  const body = markdown(fs.readFileSync(path.join(root, mdFile), 'utf8'));
  const english = lang === 'en' ? '' : `<p class="source">${esc(t.english_only)}</p>\n`;
  const main = `<section class="doc"><div class="wrap">\n${english}<div class="en" lang="en" dir="ltr">\n${body}\n</div>\n<p class="source">${esc(t[`${kind}_source`])} <a href="${REPO}${mdFile}">${mdFile}</a></p>\n</div></section>`;
  return page(lang, `${kind}.html`, main, { title: `${t[`${kind}_title`]}: Steam Enhancer`, description: t[`${kind}_desc`] }, strings);
}

function build(out) {
  const strings = JSON.parse(fs.readFileSync(path.join(src, '_strings.json'), 'utf8'));
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'img'), { recursive: true });
  fs.copyFileSync(path.join(src, 'style.css'), path.join(out, 'style.css'));
  fs.copyFileSync(path.join(root, 'store-assets', 'icon', 'store-icon-128x128.png'), path.join(out, 'img', 'icon.png'));
  fs.copyFileSync(path.join(root, 'extension', 'icons', 'icon32.png'), path.join(out, 'img', 'favicon.png'));
  fs.writeFileSync(path.join(out, '.nojekyll'), '');
  for (const lang of LANGS) {
    const dir = lang === 'en' ? out : path.join(out, lang);
    fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
    for (const s of SHOTS) fs.copyFileSync(path.join(root, 'store-assets', 'localized', lang, s), path.join(dir, 'img', s));
    const home = readPage(path.join(src, lang === 'en' ? '' : lang, 'index.html'));
    fs.writeFileSync(path.join(dir, 'index.html'), page(lang, 'index.html', home.main, home.meta, strings));
    fs.writeFileSync(path.join(dir, 'privacy.html'), docPage(lang, strings, 'privacy', 'store-assets/privacy-policy.md'));
    fs.writeFileSync(path.join(dir, 'changelog.html'), docPage(lang, strings, 'changelog', 'CHANGELOG.md'));
  }
  return out;
}

module.exports = { build, markdown, LANGS };
if (require.main === module) {
  const out = path.resolve(process.argv[2] || path.join(root, '.artifacts', 'site-dist'));
  build(out);
  console.log(`OK  site built in ${path.relative(root, out) || out}`);
}
