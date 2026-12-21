#!/usr/bin/env node
// Store descriptions (store-assets/descriptions/<locale>.txt): one per locale in _locales, every required link,
// no Markdown (Chrome and Edge show plain text), within the stores' length limits, and the expected sections.
// Exits 1 on the first run with any problem.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'store-assets', 'descriptions');
const version = JSON.parse(fs.readFileSync(path.join(root, 'extension', 'manifest.json'), 'utf8')).version;

const LINKS = [
  'https://drummingbird1.github.io/steam-enhancer/',
  'https://solvaris-website.pages.dev/projects/steam-enhancer/',
  'https://solvaris-website.pages.dev/',
  'https://github.com/DrummingBird1/steam-enhancer/blob/main/store-assets/privacy-policy.md',
  'https://github.com/DrummingBird1/steam-enhancer/issues',
  'https://ko-fi.com/solvaris1',
  'https://buymeacoffee.com/solvaris',
  'https://www.patreon.com/c/Solvaris',
];
const MARKDOWN = [
  [/^\s{0,3}#{1,6}\s/m, 'a # heading'],
  [/\*\*|__/, 'bold markers'],
  [/\[[^\]\n]*\]\([^)\n]*\)/, 'a [text](link)'],
  [/`/, 'a backtick'],
  [/^\s*[-*+]\s/m, 'a Markdown list item (use •)'],
  [/^\s*>/m, 'a quote'],
  [/^\s*(-{3,}|\*{3,})\s*$/m, 'a rule line'],
];
const PRIVATE = [
  [/[\w.+-]+@[\w-]+\.[a-z]{2,}/i, 'an email address'],
  [/\b[A-Z]:[\\/]/, 'a drive path'],
  [/\\Users\\|\/Users\//i, 'a user folder'],
];
// Edge: 250 to 10,000 characters. Chrome allows 16,000; AMO more. The tightest one wins.
const MIN = 250, MAX = 10000;
const SECTIONS = ['🔒', '🆕', '🔗'];

const problems = [];
const locales = fs.readdirSync(path.join(root, 'extension', '_locales')).filter((d) => fs.statSync(path.join(root, 'extension', '_locales', d)).isDirectory());
for (const loc of locales) {
  const file = path.join(dir, `${loc}.txt`);
  if (!fs.existsSync(file)) { problems.push(`${loc}: no store-assets/descriptions/${loc}.txt`); continue; }
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); // a Windows checkout has CRLF
  const say = (m) => problems.push(`${loc}: ${m}`);
  for (const l of LINKS) if (!text.includes(l)) say(`missing link ${l}`);
  for (const [re, what] of MARKDOWN) if (re.test(text)) say(`Markdown: ${what}`);
  for (const [re, what] of PRIVATE) if (re.test(text)) say(`private detail: ${what}`);
  const n = [...text].length;
  if (n < MIN || n > MAX) say(`${n} characters (stores take ${MIN} to ${MAX})`);
  for (const s of SECTIONS) if (!text.includes(`\n${s} `)) say(`no ${s} section`);
  if (!text.includes(version)) say(`"new in" does not name version ${version}`);
  const news = text.split(/\n🆕 [^\n]*\n/)[1]?.split(/\n\n/)[0] || '';
  const lines = news.split('\n').filter((l) => l.startsWith('• ')).length;
  if (lines < 3 || lines > 5) say(`"new in" has ${lines} lines (3 to 5)`);
  if (/^\s*$/.test(text.split('\n')[0])) say('does not open with a sentence');
  syncListing(loc, text, news, say);
}

// store-assets/listing/<locale>.md carries a copy of the description and of its "new in" lines, between
// BEGIN/END markers, so each document is complete. --write fills them in; without it a stale copy fails.
function syncListing(loc, text, news, say) {
  const file = path.join(root, 'store-assets', 'listing', `${loc}.md`);
  if (!fs.existsSync(file)) { say(`no store-assets/listing/${loc}.md`); return; }
  const raw = fs.readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let md = raw.replace(/\r\n/g, '\n');
  const blocks = {
    description: '```text\n' + text.replace(/\n+$/, '') + '\n```',
    'whats-new': news.split('\n').filter((l) => l.startsWith('• ')).join('\n'),
  };
  for (const [name, body] of Object.entries(blocks)) {
    const re = new RegExp(`(<!-- BEGIN ${name}[^\\n]*-->\\n)[\\s\\S]*?(<!-- END ${name} -->)`);
    if (!re.test(md)) { say(`listing/${loc}.md has no ${name} markers`); continue; }
    md = md.replace(re, (_, a, b) => `${a}${body}\n${b}`);
  }
  if (md === raw.replace(/\r\n/g, '\n')) return;
  if (process.argv.includes('--write')) fs.writeFileSync(file, md.replace(/\n/g, eol));
  else say(`listing/${loc}.md is out of date with descriptions/${loc}.txt (run with --write)`);
}
for (const f of fs.readdirSync(dir)) {
  if (!locales.includes(f.replace(/\.txt$/, ''))) problems.push(`${f}: no such locale in _locales`);
}

if (problems.length) {
  for (const p of problems) console.error(`FAIL  ${p}`);
  process.exit(1);
}
console.log(`OK  store descriptions: ${locales.length} locales (${locales.join(', ')}), ${LINKS.length} links each, no Markdown.`);
