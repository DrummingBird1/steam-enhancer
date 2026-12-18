// Store app/sub/bundle pages — Price panels: lowest/historical price, Steam price chart, regional prices,
// bundle math, price alerts and the since-last-visit price-drop tag.
// Registers into SE.storePage.panels; src/content/app.js decides which run.
(function () {
  'use strict';
  const SE = window.SteamEnhancer;
  const { panelBody, itadKeyNotice } = SE.storePage;

  async function addPriceBox(appid, settings) {
    const body = panelBody(); if (!body) return;
    const row = SE.el('div', { class: 'se-row se-price-row' }, SE.el('span', { class: 'se-muted' }, SE.t('checkingDeals')));
    body.appendChild(row);
    const sum = await SE.priceSummary(appid, SE.ctx.country);
    row.innerHTML = '';
    if (sum === 'needsItadKey') {
      // Works without a key: the lowest price this browser has seen on its own visits. Not the historical low.
      const cur = SE.detectSteamCurrency();
      const series = cur ? (await SE.priceHistory.get(appid, cur))?.series || [] : [];
      if (series.length) {
        const low = series.reduce((a, b) => (b[1] < a[1] ? b : a));
        row.appendChild(SE.el('div', null, SE.t('lowestSeen', new Date(series[0][0]).toISOString().slice(0, 10), SE.formatMoney(low[1], cur))));
      }
      row.appendChild(itadKeyNotice());
      return;
    }
    if (sum === 'unavailable') { row.appendChild(SE.el('span', { class: 'se-muted' }, SE.t('itadUnavailable'))); return; }
    if (!sum) { row.appendChild(SE.el('span', { class: 'se-muted' }, SE.t('noDealData'))); return; }
    // "Lowest current price" and "Historical low" are separate settings.
    const cur = settings?.showLowestPrice ? sum.currentLow : null;
    if (cur) {
      const dispRow = SE.el('div', null,
        SE.el('span', { class: 'se-label' }, SE.t('lowestNow')),
        SE.el('a', { href: cur.url, target: '_blank', rel: 'noopener', class: 'se-link' },
          `${SE.formatMoney(cur.price, cur.currency || 'USD')} @ ${cur.shop}` + (cur.cut ? ` (-${cur.cut}%)` : ''))
      );
      row.appendChild(dispRow);
      SE.fx.toDisplay(cur.price, cur.currency || 'USD').then((conv) => {
        if (conv) dispRow.appendChild(SE.el('span', { class: 'se-muted' }, ` (≈ ${SE.formatMoney(conv.amount, conv.currency)})`));
      });
    }
    if (settings?.showPriceHistory && sum.historicalLow) {
      const h = sum.historicalLow;
      const date = h.timestamp ? new Date(h.timestamp).toISOString().slice(0, 10) : '';
      const histRow = SE.el('div', null,
        SE.el('span', { class: 'se-label' }, SE.t('historicalLow')),
        `${SE.formatMoney(h.price, h.currency || 'USD')} @ ${h.shop}${h.cut ? ' (-' + h.cut + '%)' : ''}${date ? ' · ' + date : ''}`
      );
      row.appendChild(histRow);
      SE.fx.toDisplay(h.price, h.currency || 'USD').then((conv) => {
        if (conv) histRow.appendChild(SE.el('span', { class: 'se-muted' }, ` (≈ ${SE.formatMoney(conv.amount, conv.currency)})`));
      });
    }
    if (sum.slug) {
      row.appendChild(SE.el('div', null,
        SE.el('a', { href: `https://isthereanydeal.com/game/${sum.slug}/info/`, target: '_blank', rel: 'noopener', class: 'se-link' }, SE.t('viewOnItad'))
      ));
    }
  }

  // Steam's price in a spread of storefront regions, converted to one currency
  // (Options → display currency, else your own country's) so they can actually
  // be compared, cheapest first, each against your own price.
  const REGIONS = ['us', 'gb', 'de', 'pl', 'br', 'tr', 'ar', 'in', 'ua', 'kz', 'jp', 'au'];
  async function addRegionalPricing(appid, settings) {
    const body = panelBody(); if (!body) return;
    const mine = SE.ctx.country;
    const target = String(settings?.displayCurrency || '').trim().toUpperCase() || SE.currency.forCountry(mine);
    const out = SE.el('div', { class: 'se-muted' }, SE.t('mktFetching'));
    body.appendChild(SE.el('div', { class: 'se-row' }, SE.el('span', { class: 'se-label' }, SE.t('regional')), out));

    const rows = [];
    const regions = SE.currency.parseRegionList(settings?.regionalCountries, REGIONS);
    for (const cc of [...new Set([mine, ...regions])]) {
      const r = await SE.api.appDetails(appid, cc);
      // A refused request is not "not sold there": say so instead of showing a table with holes in it.
      if (r?.rateLimited) { out.textContent = SE.t('steamBusy', new Date(r.retryAt || Date.now() + 60_000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })); return; }
      const po = r?.data?.[appid]?.data?.price_overview;
      if (!po || !Number.isFinite(po.final)) { rows.push({ cc, amount: null }); continue; }
      const local = po.final / 100;
      const amount = await SE.fx.convert(local, po.currency, target);
      rows.push({ cc, amount: Number.isFinite(amount) ? amount : null, local: po.final_formatted, discount: po.discount_percent || 0 });
    }
    const ranked = SE.compareRegions(rows, mine);
    // Prices came back but none could be converted: the exchange-rate service
    // isn't answering, which is different from "no prices".
    if (!ranked.length) { out.textContent = SE.t(rows.some((r) => r.local) ? 'fxUnavailable' : 'noDealData'); return; }

    const table = SE.el('table', { class: 'se-region-table' },
      ...ranked.map((r) => SE.el('tr', { class: r.mine ? 'se-region-mine' : '' },
        SE.el('td', null, r.cc.toUpperCase() + (r.mine ? ` (${SE.t('regionYou')})` : '')),
        SE.el('td', null, SE.formatMoney(r.amount, target)),
        SE.el('td', { class: 'se-muted' }, r.local || ''),
        SE.el('td', null, r.mine || r.pct == null ? '' : SE.tag(`${r.pct > 0 ? '+' : ''}${r.pct}%`, r.pct < 0 ? 'good' : 'ignored')),
        SE.el('td', null, r.discount ? SE.tag(`-${r.discount}%`, 'wish') : '')
      )));
    out.replaceWith(table);
    body.appendChild(SE.el('div', { class: 'se-row se-muted' }, SE.t('regionNote', target)));
  }

  async function addPriceChart(appid) {
    const body = panelBody(); if (!body) return;
    // Steam's own price over the last three years, from ITAD's history log.
    // (Until 1.4.x this read a `lows` field the overview endpoint doesn't
    // have, so the chart never rendered.) Without an ITAD key — or for games
    // ITAD doesn't track — fall back to the prices this browser has seen on
    // its own visits to this page.
    let points = [], currency = null, note = null;
    const lookup = await SE.api.itadLookup(appid);
    const game = lookup?.ok ? SE.itad.gameFromLookup(lookup.data) : null;
    if (game) {
      const r = await SE.api.itadHistory(game.id, SE.ctx.country);
      points = SE.itad.historyPoints(r?.ok ? r.data : null);
      currency = points[0]?.currency || null;
    }
    if (points.length < 2) {
      currency = SE.detectSteamCurrency();
      const seen = await SE.priceHistory.get(appid, currency);
      points = (seen?.series || []).map(([t, v]) => ({ t, v }));
      note = SE.t('chartFromVisits');
    }
    // One remembered visit is a dot, not a history.
    if (!points.length || (note && points.length < 2)) return;
    // How long the current price has held and when it last dropped, from the
    // real change log (before it is extended to today below).
    const stats = SE.itad.priceStats(points, Date.now());

    // History only logs changes; extend the last price to today so the line
    // reaches the present.
    points.push({ ...points[points.length - 1], t: Date.now() });

    body.appendChild(SE.el('div', { class: 'se-row se-label' }, SE.t('priceHistoryLabel')));
    body.appendChild(SE.priceChart(points, { currency, note }));
    if (!note) body.appendChild(SE.el('div', { class: 'se-row se-muted' }, SE.itadCredit(game.slug)));
    if (stats) {
      const day = (t) => new Date(t).toISOString().slice(0, 10);
      const text = stats.dropIsCurrent ? SE.t('priceStatsDropped', day(stats.lastDropAt), stats.lastDropDaysAgo)
        : stats.lastDropAt != null ? SE.t('priceStatsHeld', stats.heldDays, day(stats.lastDropAt), stats.lastDropDaysAgo)
        : SE.t('priceStatsNoDrop', stats.heldDays);
      body.appendChild(SE.el('div', { class: 'se-row se-muted' }, text));
    }
  }

  // Steam shows "Buy as a bundle" boxes on the app page when this game is part
  // of a relevant bundle. Best-effort: extract the bundle's listed apps and its
  // discounted total, then compare against those apps' own current prices to
  // show whether buying separately would actually be cheaper. Selectors are
  // guesses at Steam's bundle-purchase markup; if Steam's DOM differs this
  // silently finds nothing (SE.safe-guarded by the caller).
  async function addBundleSavings(appid, settings) {
    const bundleBoxes = SE.$$('.game_area_purchase_bundle, .game_area_purchase_game[data-ds-bundleid], .bundle_base_page_content');
    if (!bundleBoxes.length) return;
    const country = SE.ctx.country, pageCurrency = SE.detectSteamCurrency();

    for (const box of bundleBoxes.slice(0, 2)) {
      const bundlePriceEl = box.querySelector('.discount_final_price, .price, .game_purchase_price');
      const bundlePrice = bundlePriceEl ? SE.parsePrice(bundlePriceEl.textContent) : null;
      if (bundlePrice == null) continue;

      const subIds = SE.$$('[data-ds-appid]', box)
        .map(el => el.getAttribute('data-ds-appid'))
        .filter((id, i, arr) => id && arr.indexOf(id) === i);
      if (subIds.length < 2 || subIds.length > 12) continue;

      const prices = [];
      for (const id of subIds) {
        const po = (await SE.api.appDetails(id, country))?.data?.[id]?.data?.price_overview;
        prices.push(po ? { price: po.final / 100, currency: po.currency } : null);
        if (!po) break;
      }
      const sum = SE.prices.sumSeparately(prices, subIds.length, pageCurrency);
      if (sum == null) continue;

      const diff = sum - bundlePrice;
      panelBody()?.appendChild(SE.el('div', { class: 'se-row' },
        SE.el('span', { class: 'se-label' }, SE.t('bundleMath')),
        `${subIds.length} ${SE.t('itemsSeparately')} ≈ ${sum.toFixed(2)} ${SE.t('vsBundle')} ${bundlePrice.toFixed(2)} — `,
        diff > 0.01
          ? SE.tag(`${SE.t('saveWord')} ${diff.toFixed(2)} ${SE.t('inBundle')}`, 'good')
          : SE.tag(SE.t('bundleNotCheaper'), 'ignored')
      ));
      break; // one box is enough context
    }
  }

  // Store-page-level price alert. Writes into the same se_wishlist_targets map
  // that wishlist.js's per-row inputs use, so a target set here also shows up
  // there and vice versa, and the background alarm (handlePriceAlertPoll) checks
  // both the same way.
  async function addStorePriceAlert(appid) {
    const body = panelBody(); if (!body) return;
    const targets = await new Promise((r) => chrome.storage.local.get(['se_wishlist_targets'], (d) => r(d.se_wishlist_targets || {})));
    const input = SE.el('input', { type: 'number', step: '0.01', min: '0', class: 'se-input', style: { width: '90px' }, placeholder: 'e.g. 9.99' });
    // The hourly check asks for the prices of your country in Options, if you set one. The target has to be in that
    // currency, not in the one this page happens to show.
    const chosen = String(SE.ctx.settings.countryOverride || '').trim();
    const cur = (!chosen && SE.detectSteamCurrency()) || SE.currency.forCountry(SE.ctx.country);
    const note = SE.el('span', { class: 'se-desk-warn' });
    const show = (t) => { note.textContent = t?.currency && t.currency !== cur ? ` ${SE.t('targetPaused', t.currency)}` : ''; };
    const saved = SE.targets.read(targets[appid]);
    input.value = saved ? String(saved.amount) : '';
    show(saved);
    input.addEventListener('change', async () => {
      const v = parseFloat(input.value);
      const all = await new Promise((r) => chrome.storage.local.get(['se_wishlist_targets'], (d) => r(d.se_wishlist_targets || {})));
      const next = SE.targets.make(v, cur);
      if (next) all[appid] = next; else delete all[appid];
      show(next);
      chrome.storage.local.set({ se_wishlist_targets: all });
    });
    body.appendChild(SE.el('div', { class: 'se-row' },
      SE.el('span', { class: 'se-label' }, SE.t('alertMeAt')), input, ` ${cur}`,
      SE.el('span', { class: 'se-muted' }, ` (${SE.t('alertCheckedHourly')})`), note,
      SE.ctx.settings.itadApiKey ? null : SE.el('div', null, itadKeyNotice())
    ));
  }

  // Price per hour: your own hours when you own it (your Steam Web API key), else the median playtime of the reviews
  // Steam shows on the page (nothing is requested for them). Says which. Kept per game for the wishlist's sort.
  async function addPricePerHour(appid, settings) {
    if (SE.$('#se-per-hour')) return;
    // The first way to buy the game itself (not a demo), else the first price on the page, as trackPriceDrop reads it.
    const priceEl = SE.$('.game_area_purchase_game:not(.demo_above_purchase) .discount_final_price, .game_area_purchase_game:not(.demo_above_purchase) .game_purchase_price')
      || SE.$('.game_purchase_price, .discount_final_price');
    const price = priceEl ? SE.parsePrice(priceEl.textContent) : null;
    if (price == null) return;
    let entry = null;
    const owned = SE.ctx?.colls?.owned?.has?.(Number(appid)) || SE.ctx?.colls?.owned?.has?.(String(appid));
    if (owned && settings.steamWebApiKey) {
      const me = await SE.storePage.ownSteamId(settings.steamWebApiKey);
      const lib = me ? await SE.api.library(me, settings.steamWebApiKey) : null;
      const g = lib?.ok ? (lib.data?.games || []).find((x) => String(x[0]) === String(appid)) : null;
      if (g && g[2] >= 30) entry = { h: Math.round((g[2] / 60) * 10) / 10, src: 'own', n: 1 };
    }
    if (!entry) {
      // The review cards load after the page; "1,234.5 hrs on record", "1.234,5 Std. insgesamt", … — the first number.
      await SE.waitFor('.review_box .hours', { timeout: 6000 }).catch(() => null);
      const seen = new Set(), hours = [];
      for (const card of SE.$$('.review_box')) {
        const id = card.querySelector('[id^="ReviewContent"]')?.id || card.querySelector('.persona_name a')?.href || card;
        if (seen.has(id)) continue; // Steam shows some reviews twice (most helpful and recent)
        seen.add(id);
        const h = SE.parsePrice(card.querySelector('.hours')?.textContent);
        if (h != null) hours.push(h);
      }
      const r = SE.playtime.fromHours(hours);
      if (r) entry = { ...r, src: 'reviews' };
    }
    const per = entry ? SE.playtime.perHour(price, entry.h) : null;
    const cur = SE.detectSteamCurrency();
    if (per == null) return;
    const where = entry.src === 'own' ? SE.t('perHourOwn', entry.h) : SE.t('perHourReviews', entry.h, entry.n);
    panelBody()?.appendChild(SE.el('div', { class: 'se-row', id: 'se-per-hour' },
      SE.el('span', { class: 'se-label' }, SE.t('perHour')),
      SE.el('strong', null, cur ? SE.formatMoney(per, cur) : per.toFixed(2)), ' ', SE.el('span', { class: 'se-muted' }, where)));
    const box = (await chrome.storage.local.get(SE.playtime.KEY))[SE.playtime.KEY];
    await chrome.storage.local.set({ [SE.playtime.KEY]: SE.playtime.remember(box, appid, entry) });
  }

  async function trackPriceDrop(appid) {
    const priceEl = SE.$('.game_purchase_price, .discount_final_price');
    const cur = priceEl ? SE.parsePrice(priceEl.textContent) : null;
    if (cur == null) return;
    const prev = await SE.priceHistory.record(appid, cur, SE.detectSteamCurrency());
    if (prev && prev.price > cur) {
      const drop = SE.fmtPercent(prev.price, cur);
      panelBody()?.appendChild(SE.el('div', { class: 'se-row' },
        SE.tag(`${SE.t('priceDrop')} -${drop}%`, 'good'),
        ` ${SE.t('sinceLastVisit')} (${prev.price.toFixed(2)} ${SE.arrow()} ${cur.toFixed(2)})`
      ));
    }
  }

  Object.assign(SE.storePage.panels, { addPricePerHour, addPriceBox, addRegionalPricing, addPriceChart, addBundleSavings, addStorePriceAlert, trackPriceDrop });
})();
