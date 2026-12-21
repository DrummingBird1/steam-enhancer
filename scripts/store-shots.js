#!/usr/bin/env node
// Makes the store images in store-assets/ from the extension itself: it runs in a real browser against the local
// stand-in for Steam (tests/e2e), with invented games and items, and the captures are placed on captioned pages.
// Usage: SE_PLAYWRIGHT=<folder with playwright-core> node scripts/store-shots.js [language ...]
const fs = require('fs');
const path = require('path');
const { start } = require('../tests/e2e/server');
const { chromium } = require('../tests/e2e/browser');
const { ITEMS } = require('../tests/e2e/pages');

const root = path.join(__dirname, '..');
const out = path.join(root, 'store-assets');
const COMMUNITY = 'https://steamcommunity.com', STORE = 'https://store.steampowered.com';

// [headline, its highlighted end, points]
const L = {
  en: { dir: 'en', locale: 'en-US', cc: 'US', cur: 'USD', wallet: 1, rate: 1, demo: 'Demo data: invented games, items and prices. Unofficial, not affiliated with Valve.', tag: 'Clear prices, fees and trades on Steam', sub: 'Unofficial extension · open source · no telemetry',
    store: ['See the whole price story,', 'right on the game page', ['Price chart: three years, hover for the date', 'Lowest price now and the all-time low', 'Regional prices in your currency']],
    wishlist: ['Your whole wishlist', 'in one clear table', ['Price, discount, historical low, reviews, Steam Deck and your alert price. Export to CSV or JSON.']],
    desk: ['Know what you will receive', 'before you sell', ['What the buyer pays, Steam’s fee and what is left for you. It only calculates: you sell in Steam’s own window.']],
    trade: ['Trade offers:', 'see what changed', ['Values for both sides, and a clear note when an item was replaced by another copy with the same name.']],
    options: ['Your keys and settings', 'stay yours', ['No account and no telemetry', 'API keys stay in this browser', 'Keys are left out of the backup unless you ask', 'Works in five languages']] },
  he: { dir: 'he', locale: 'he', cc: 'IL', cur: 'ILS', wallet: 35, rate: 3.6, demo: 'נתוני הדגמה: משחקים, פריטים ומחירים מומצאים. תוסף לא רשמי, ללא קשר ל־Valve.',
    store: ['כל סיפור המחיר,', 'ישר בעמוד המשחק', ['גרף מחירים: שלוש שנים, עם תאריך במעבר עכבר', 'המחיר הנמוך עכשיו והשפל ההיסטורי', 'מחירים אזוריים במטבע שלכם']],
    wishlist: ['כל רשימת המשאלות', 'בטבלה אחת ברורה', ['מחיר, הנחה, שפל היסטורי, ביקורות, Steam Deck ומחיר ההתראה שלכם. ייצוא ל־CSV או JSON.']],
    desk: ['לדעת כמה תקבלו', 'לפני שמוכרים', ['כמה הקונה משלם, מה העמלה של Steam ומה נשאר לכם. התוסף רק מחשב: מוכרים בחלון של Steam עצמו.']],
    trade: ['הצעות טרייד:', 'רואים מה השתנה', ['שווי לשני הצדדים, והודעה ברורה כשפריט הוחלף בעותק אחר עם אותו שם.']],
    options: ['המפתחות וההגדרות', 'נשארים שלכם', ['בלי חשבון ובלי טלמטריה', 'מפתחות API נשארים בדפדפן הזה', 'הגיבוי לא כולל מפתחות, אלא אם ביקשתם', 'עובד בחמש שפות']] },
  de: { dir: 'de', locale: 'de', cc: 'DE', cur: 'EUR', wallet: 3, rate: 0.92, demo: 'Demodaten: erfundene Spiele, Gegenstände und Preise. Inoffiziell, nicht mit Valve verbunden.',
    store: ['Der ganze Preisverlauf,', 'direkt auf der Spieleseite', ['Preisdiagramm: drei Jahre, Datum beim Überfahren', 'Günstigster Preis jetzt und Tiefstpreis', 'Regionalpreise in deiner Währung']],
    wishlist: ['Deine ganze Wunschliste', 'in einer klaren Tabelle', ['Preis, Rabatt, Tiefstpreis, Rezensionen, Steam Deck und dein Alarmpreis. Export als CSV oder JSON.']],
    desk: ['Wissen, was du erhältst,', 'bevor du verkaufst', ['Was der Käufer zahlt, Steams Gebühr und was dir bleibt. Es wird nur gerechnet: Verkauft wird in Steams eigenem Fenster.']],
    trade: ['Tauschangebote:', 'sehen, was sich geändert hat', ['Werte für beide Seiten und ein klarer Hinweis, wenn ein Gegenstand durch ein anderes Exemplar mit gleichem Namen ersetzt wurde.']],
    options: ['Deine Schlüssel und', 'Einstellungen bleiben bei dir', ['Kein Konto, keine Telemetrie', 'API-Schlüssel bleiben in diesem Browser', 'Sicherung ohne Schlüssel, außer du willst es', 'In fünf Sprachen']] },
  ru: { dir: 'ru', locale: 'ru', cc: 'US', cur: 'USD', wallet: 1, rate: 1, demo: 'Демоданные: вымышленные игры, предметы и цены. Неофициальное расширение, не связано с Valve.',
    store: ['Вся история цены', 'прямо на странице игры', ['График цен: три года, дата при наведении', 'Лучшая цена сейчас и исторический минимум', 'Региональные цены в вашей валюте']],
    wishlist: ['Весь список желаемого', 'в одной понятной таблице', ['Цена, скидка, минимум, обзоры, Steam Deck и ваша целевая цена. Экспорт в CSV или JSON.']],
    desk: ['Узнайте, сколько получите,', 'до продажи', ['Сколько платит покупатель, комиссия Steam и что остаётся вам. Только расчёт: продаёте вы в окне самого Steam.']],
    trade: ['Обмены:', 'видно, что изменилось', ['Стоимость для обеих сторон и заметное предупреждение, если предмет заменили другим экземпляром с тем же названием.']],
    options: ['Ваши ключи и настройки', 'остаются у вас', ['Без аккаунта и телеметрии', 'API-ключи хранятся в этом браузере', 'Копия без ключей, если вы не попросите', 'Работает на пяти языках']] },
  pt_BR: { dir: 'pt_BR', locale: 'pt-BR', cc: 'BR', cur: 'BRL', wallet: 7, rate: 5.4, demo: 'Dados de demonstração: jogos, itens e preços inventados. Não oficial, sem vínculo com a Valve.',
    store: ['Toda a história do preço', 'na própria página do jogo', ['Gráfico de preços: três anos, com data ao passar o mouse', 'Menor preço agora e o menor já visto', 'Preços regionais na sua moeda']],
    wishlist: ['Sua lista de desejos inteira', 'em uma tabela clara', ['Preço, desconto, menor preço, avaliações, Steam Deck e seu preço de alerta. Exporte em CSV ou JSON.']],
    desk: ['Saiba quanto você recebe', 'antes de vender', ['Quanto o comprador paga, a taxa da Steam e o que sobra para você. Só calcula: a venda é feita na janela da própria Steam.']],
    trade: ['Ofertas de troca:', 'veja o que mudou', ['Valores dos dois lados e um aviso claro quando um item é trocado por outra cópia com o mesmo nome.']],
    options: ['Suas chaves e configurações', 'continuam suas', ['Sem conta e sem telemetria', 'Chaves de API ficam neste navegador', 'Backup sem chaves, a menos que você peça', 'Funciona em cinco idiomas']] }
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const uri = (b) => `data:image/png;base64,${b.toString('base64')}`;
const CSS = `*{box-sizing:border-box}body{margin:0;color:#dbe6f0;font-family:"Segoe UI",Arial,sans-serif;background:radial-gradient(1100px 700px at 75% 30%,#24384a,#151e2a 75%)}
h1{margin:0;color:#fff;font-weight:700;line-height:1.15}h1 b{color:#67c1f5}`;

// Tile and banner texts for the other languages (machine translations, not yet read by a native speaker).
const TILES = {
  he: ['מחירים, עמלות וטריידים ברורים ב־Steam', 'תוסף לא רשמי · קוד פתוח · בלי טלמטריה'],
  de: ['Klare Preise, Gebühren und Tauschangebote bei Steam', 'Inoffizielle Erweiterung · Open Source · keine Telemetrie'],
  ru: ['Понятные цены, комиссии и обмены в Steam', 'Неофициальное расширение · открытый код · без телеметрии'],
  pt_BR: ['Preços, taxas e trocas claros na Steam', 'Extensão não oficial · código aberto · sem telemetria']
};
// A Hebrew maqaf joins a prefix to the next word (ב־Steam): a word joiner after it keeps them on one line.
const keep = (t) => t.replace(/\u05BE/g, '\u05BE\u2060');
for (const [k, [tag, sub]] of Object.entries(TILES)) Object.assign(L[k], { tag: keep(tag), sub: keep(sub) });
// Three short labels for the banner (machine translations except en and he).
const CHIPS = {
  en: ['Price history and lows', 'Fees before you sell', 'What changed in a trade'],
  he: ['היסטוריית מחירים ושפל', 'עמלות לפני שמוכרים', 'מה השתנה בטרייד'],
  de: ['Preisverlauf und Tiefstpreise', 'Gebühren vor dem Verkauf', 'Änderungen im Tausch'],
  ru: ['История цен и минимумы', 'Комиссия до продажи', 'Что изменилось в обмене'],
  pt_BR: ['Histórico e menores preços', 'Taxas antes de vender', 'O que mudou na troca'],
};
for (const [k, chips] of Object.entries(CHIPS)) L[k].chips = chips;

function card(l, [head, hi, points], img, wide) {
  const rtl = l.dir === 'he';
  const foot = `<footer>${esc(l.demo)}</footer>`;
  const base = `${CSS}body{width:1280px;height:800px;padding:44px 56px 0;position:relative;overflow:hidden}footer{position:absolute;inset:auto 56px 20px;font-size:15px;color:#a9b8c6}img{display:block;border-radius:8px;box-shadow:0 18px 50px #0009,0 0 0 1px #3d5a73}`;
  const body = wide
    ? `<style>${base}h1{font-size:42px}p{font-size:20px;line-height:1.45;margin:12px 0 26px;max-width:1100px}img{max-width:1168px;max-height:520px;margin:0 auto}</style><h1>${esc(head)} <b>${esc(hi)}</b></h1><p>${esc(points[0])}</p><img src="${uri(img)}">${foot}`
    : `<style>${base}main{display:flex;gap:48px;align-items:center;height:690px}main>div{flex:1}h1{font-size:44px}ul{list-style:none;padding:0;margin:30px 0 0;font-size:21px;line-height:1.4}li{margin:0 0 16px;padding-inline-start:28px;position:relative}li::before{content:"";position:absolute;inset-inline-start:0;top:10px;width:10px;height:10px;background:#a4d007;border-radius:2px}section{display:grid;gap:18px}img{max-height:690px;max-width:610px}section img:not(:only-child){width:590px;max-height:none}</style><main><div><h1>${esc(head)} <b>${esc(hi)}</b></h1><ul>${points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><section>${[].concat(img).map((i) => `<img src="${uri(i)}">`).join('')}</section></main>${foot}`;
  return `<!doctype html><html lang="${l.locale}" dir="${rtl ? 'rtl' : 'ltr'}"><meta charset="utf-8"><body>${body}</body></html>`;
}

async function language(key) {
  const l = L[key], s = await start();
  const b = await chromium(path.join(root, 'extension'), s.port, { locale: l.locale, scale: 2 });
  const dir = path.join(out, 'localized', l.dir);
  fs.mkdirSync(dir, { recursive: true });
  const money = (cents) => new Intl.NumberFormat(l.locale === 'he' ? 'en' : l.locale, { style: 'currency', currency: l.cur }).format(cents / 100);
  const at = (usd) => Math.round(usd * l.rate);
  const setup = () => {
    s.reset();
    Object.assign(s.state, { country: l.cc, money });
    s.state.wallet.wallet_currency = l.wallet;
    s.state.prices = { [ITEMS[0].hash]: { low: at(1240), median: at(1265) }, [ITEMS[2].hash]: { low: at(115), median: at(118) } };
    s.state.books = { [ITEMS[0].hash]: { currency: l.wallet, buy: at(1190), sell: at(1240) }, [ITEMS[2].hash]: { currency: l.wallet, buy: at(108), sell: at(115) } };
  };
  const off = Object.fromEntries(['showSteamDBLink', 'showProtonDB', 'showDeckBadge', 'showHowLongToBeat', 'showPlayersOnline', 'showAchievementStats', 'showDlcCheck', 'showCardSetValue', 'showReviewBreakdown', 'showLiveReviewFilters', 'showBestReview', 'showReviewBombDetector', 'showFab'].map((k) => [k, false]));
  await new Promise((r) => setTimeout(r, 1500));
  await b.worker.evaluate((o) => Promise.all([
    chrome.storage.sync.set({ se_settings_v1: { ...o, showRegionalPricing: true, regionalCountries: 'us, il, de, br, gb, pl' } }),
    chrome.storage.local.set({ se_show_onboarding: false, se_show_changelog: false, se_settings_local_v1: { itadApiKey: 'demo' } })]), off);
  const p = await b.ctx.newPage();
  const frame = await b.ctx.newPage();
  const save = async (n, name, text, img, wide) => {
    await frame.setViewportSize({ width: 1280, height: 800 });
    await frame.setContent(card(l, text, img, wide), { waitUntil: 'load' });
    await frame.screenshot({ path: path.join(dir, `screenshot-${n}-${name}.png`), scale: 'css' });
  };

  setup();
  await p.setViewportSize({ width: 1180, height: 1400 });
  await p.goto(`${STORE}/app/900010/`);
  await p.waitForSelector('.se-region-table', { timeout: 60000 });
  await p.waitForSelector('#se-panel svg');
  await p.evaluate(() => { document.querySelector('.rightcol').style.width = '420px'; });
  await p.waitForTimeout(500);
  // Two parts of the same panel, so that the text is readable: prices with regions, and the chart.
  const parts = await p.evaluate(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect(), a = r('#se-panel'), t = r('#se-panel .se-region-table'), c = r('#se-panel .se-chart'), x = a.left + scrollX, at = (y0, y1) => ({ x, y: y0 + scrollY, width: a.width, height: y1 - y0 });
    return [at(a.top, t.bottom + 8), at(c.top - 8, c.bottom + 6)];
  });
  const shotChart = await p.screenshot({ clip: parts[1], fullPage: true });
  await save(1, 'store-page', l.store, [await p.screenshot({ clip: parts[0], fullPage: true }), shotChart]);

  // Hours learned on store pages (invented), so the wishlist's price-per-hour column has numbers.
  await b.worker.evaluate(() => chrome.storage.local.get('se_hours_v1').then((d) => chrome.storage.local.set({ se_hours_v1: { ...(d.se_hours_v1 || {}),
    900020: { h: 12, src: 'reviews', n: 80, ts: 1 }, 900040: { h: 30, src: 'reviews', n: 95, ts: 1 }, 900070: { h: 8, src: 'reviews', n: 60, ts: 1 } } })));
  await p.setViewportSize({ width: 1120, height: 1400 });
  await p.goto(`${STORE}/wishlist/profiles/76561190000000001/`);
  await p.waitForSelector('.se-wl-credit');
  await save(2, 'wishlist', l.wishlist, await p.locator('.se-wl-panel').screenshot(), true);

  // For the banner only: the same panel with a believable year of prices (a slow decline with two sales).
  s.state.priceShape = [[1080, 1], [420, 1], [365, 1], [330, .62], [316, 1], [250, .86], [190, .86], [160, .48], [146, .8], [100, .7], [60, .62], [36, .3], [24, .55], [6, .08]];
  await p.setViewportSize({ width: 1180, height: 1400 });
  await p.goto(`${STORE}/app/900020/`);
  await p.waitForSelector('#se-panel svg');
  await p.evaluate(() => { document.querySelector('.rightcol').style.width = '420px'; });
  await p.waitForTimeout(500);
  const bannerChart = await p.evaluate(() => { const c = document.querySelector('#se-panel .se-chart').getBoundingClientRect(), a = document.querySelector('#se-panel').getBoundingClientRect(); return { x: a.left + scrollX, y: c.top - 8 + scrollY, width: a.width, height: c.height + 14 }; });
  const shotChartBanner = await p.screenshot({ clip: bannerChart, fullPage: true });
  delete s.state.priceShape;

  await p.setViewportSize({ width: 1180, height: 1400 });
  await p.goto(`${COMMUNITY}/id/demo/inventory/`);
  await p.waitForSelector('#se-inv-toolbar');
  await p.click('#se-inv-selmode');
  for (const id of ['101', '103', '104']) await p.locator(`.itemHolder:has([id$="_${id}"]) .se-select-checkbox`).check();
  await p.click('#se-inv-desk');
  await p.waitForFunction(() => { const r = [...document.querySelectorAll('.se-desk-row')]; return r.length === 3 && r.every((x) => !/…/.test(x.querySelector('.se-desk-market').textContent)); }, null, { timeout: 60000 });
  await p.locator('.se-desk-row').nth(1).locator('.se-desk-amount').fill('10');
  await p.waitForTimeout(500);
  await save(3, 'sell-desk', l.desk, await p.locator('#se-desk').screenshot(), true);

  s.state.trade = { mine: [ITEMS[2]], theirs: [ITEMS[0]] };
  s.state.hold = { mine: 0, theirs: 7 };
  await p.setViewportSize({ width: 780, height: 1200 });
  await p.goto(`${COMMUNITY}/tradeoffer/123/`);
  await p.waitForFunction(() => /\d[.,]\d/.test(document.querySelector('#se-trade-summary')?.textContent || ''), null, { timeout: 40000 });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { const n = document.querySelector('#their_slots .item'); n.id = 'item730_2_102'; n.rgItem.id = '102'; });
  await p.waitForFunction(() => document.querySelector('#se-trade-changes').textContent);
  await p.waitForTimeout(1500);
  const shotTrade = await p.locator('#se-trade-summary').screenshot();
  await save(4, 'trade-offer', l.trade, shotTrade, true);

  await p.setViewportSize({ width: 900, height: 900 });
  await p.goto(`chrome-extension://${b.id}/src/options/options.html`);
  await p.waitForTimeout(800);
  await save(5, 'options', l.options, await p.locator('section#prices').screenshot());

  // Every language gets its own tile and banner (store pictures per language); the logo has no text. They use the
  // icon's own colours (slate and amber) and real parts of the extension from the captures above.
  {
    const rtl = l.dir === 'he';
    const TILE_CSS = `*{box-sizing:border-box}body{margin:0;overflow:hidden;font-family:"Segoe UI",Arial,sans-serif;color:#e2e8f0;
      background:radial-gradient(900px 600px at ${rtl ? '15%' : '85%'} 20%,rgba(251,191,36,.16),transparent 60%),radial-gradient(800px 500px at ${rtl ? '90%' : '10%'} 110%,rgba(99,102,241,.18),transparent 60%),linear-gradient(160deg,#172033,#0b1120 70%)}
      h1{margin:0;color:#fff;font-weight:800;letter-spacing:-.02em;line-height:1.05}
      .tag{color:#fcd34d;font-weight:600;text-wrap:balance}.sub{color:#94a3b8}
      .chips{display:flex;flex-wrap:wrap;gap:12px}.chip{padding:9px 16px;border-radius:999px;background:rgba(251,191,36,.1);border:1px solid rgba(251,191,36,.35);color:#fde68a;font-size:21px;font-weight:600;white-space:nowrap}
      .card{position:absolute;border-radius:16px;overflow:hidden;background:#1b2838;box-shadow:0 30px 70px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.1)}.card img{display:block;width:100%}
      .bg{position:absolute;inset:0;pointer-events:none}`;
    const tile = async (name, w, h, html, to = dir) => {
      await frame.setViewportSize({ width: w, height: h });
      await frame.setContent(`<!doctype html><html lang="${l.locale}" dir="${rtl ? 'rtl' : 'ltr'}"><meta charset="utf-8"><style>${TILE_CSS}body{width:${w}px;height:${h}px;position:relative}</style><body>${html}</body>`, { waitUntil: 'load' });
      await frame.screenshot({ path: path.join(to, name), scale: 'css' });
    };
    // The extension's own icon (store-assets/icon/icon.svg), drawn at the tile's size.
    const logo = fs.readFileSync(path.join(out, 'icon', 'icon.svg'), 'utf8');
    const ball = (d) => logo.replace('<svg ', `<svg width="${d}" height="${d}" style="display:block;flex:none;filter:drop-shadow(0 ${d / 12}px ${d / 6}px rgba(0,0,0,.45))" `);
    // A faint price line in steps across the background, the same idea as the icon.
    const steps = (w, h, y0, op) => {
      const pts = [], n = 9, ys = [.55, .55, .42, .42, .62, .62, .35, .35, .48, .48, .28, .28, .4, .4, .22, .22, .3, .3].map((f) => y0 + f * h * .6);
      for (let k = 0; k <= n * 2 - 1; k++) pts.push(`${Math.round((Math.ceil(k / 2) / n) * w)},${Math.round(ys[k])}`);
      const line = rtl ? pts.map((q) => { const [x, y] = q.split(','); return `${w - x},${y}`; }).join(' ') : pts.join(' ');
      return `<svg class="bg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbbf24" stop-opacity="${op / 2}"/><stop offset="1" stop-color="#fbbf24" stop-opacity="0"/></linearGradient></defs><polygon points="${line} ${rtl ? `0,${h} ${w},${h}` : `${w},${h} 0,${h}`}" fill="url(#fade)"/><polyline points="${line}" fill="none" stroke="#fbbf24" stroke-opacity="${op}" stroke-width="3" stroke-linejoin="round"/></svg>`;
    };
    const side = rtl ? 'left' : 'right', start = rtl ? 'right' : 'left';
    const card = (img, css) => `<div class="card" style="${css}"><img src="${uri(img)}"></div>`;

    await tile('promo-small-440x280.png', 440, 280, `${steps(440, 280, 175, .3)}
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:0 34px">
        <div style="display:flex;align-items:center;gap:16px">${ball(84)}<h1 style="font-size:35px">Steam<br>Enhancer</h1></div>
        <div class="tag" style="font-size:20px;line-height:1.3">${esc(l.tag)}</div></div>`);

    await tile('promo-marquee-1400x560.png', 1400, 560, `${steps(1400, 560, 380, .24)}
      ${card(shotTrade, `width:450px;height:240px;top:40px;${side}:36px;transform:rotate(${rtl ? -3 : 3}deg)`)}
      ${card(shotChartBanner, `width:560px;top:215px;${side}:120px;transform:rotate(${rtl ? 1.5 : -1.5}deg);z-index:2`)}
      <div style="position:absolute;top:0;bottom:0;${start}:80px;width:610px;z-index:3;display:flex;flex-direction:column;justify-content:center;gap:22px">
        <div style="display:flex;align-items:center;gap:24px">${ball(116)}<h1 style="font-size:66px">Steam<br>Enhancer</h1></div>
        <div class="tag" style="font-size:31px;line-height:1.25">${esc(l.tag)}</div>
        <div class="chips">${l.chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
        <div class="sub" style="font-size:18px">${esc(l.sub)}</div></div>`);

    if (key === 'en') await tile('edge-logo-300x300.png', 300, 300, `<div style="display:grid;place-items:center;height:100%">${ball(236)}</div>`, path.join(out, 'icon'));
  }
  await b.close();
  s.stop();
  console.log(`${key}: done`);
}

(async () => {
  const want = process.argv.slice(2);
  for (const k of want.length ? want : Object.keys(L)) await language(k);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
