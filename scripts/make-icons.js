#!/usr/bin/env node
// Renders the extension icons from the SVG sources in store-assets/icon/: extension/icons/icon{16,32,48,128}.png (16 and 32
// from the simpler icon-small.svg, so they stay crisp in the toolbar) and store-assets/icon/store-icon-128x128.png
// (96 px of art with 16 px of clear space, as the Chrome Web Store asks). The promo tiles and the Edge logo come
// from scripts/store-shots.js, which uses icon.svg too.
// Usage: SE_PLAYWRIGHT=<folder with playwright-core> node scripts/make-icons.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pw = process.env.SE_PLAYWRIGHT;
const { chromium } = require(pw ? path.join(pw, 'node_modules', 'playwright-core') : 'playwright-core');
const src = (f) => fs.readFileSync(path.join(root, 'store-assets', 'icon', f), 'utf8');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 1 });
  const shot = async (svg, size, art, to) => {
    const pad = (size - art) / 2;
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;padding:${pad}px;box-sizing:border-box">${svg.replace('<svg ', `<svg width="${art}" height="${art}" style="display:block" `)}</div></body>`);
    await p.locator('div').screenshot({ path: path.join(root, to), omitBackground: true });
    console.log(`  ${to}`);
  };
  for (const s of [16, 32, 48, 128]) await shot(src(s <= 32 ? 'icon-small.svg' : 'icon.svg'), s, s, `extension/icons/icon${s}.png`);
  await shot(src('icon.svg'), 128, 96, 'store-assets/icon/store-icon-128x128.png');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
