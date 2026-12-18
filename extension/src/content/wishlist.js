// Wishlist page panel. Steam's wishlist is a React app (since late 2024) with
// none of the markup 1.4.x decorated, so this reads the data from Steam's own
// APIs instead — the wishlist (IWishlistService) and store details
// (IStoreBrowseService) — joins in ITAD's historical lows, and renders one
// sortable, filterable table above Steam's list. Parsing, sorting and export
// live in src/lib/wishlist.js (unit-tested).
(function () {
  'use strict';
  const SE = window.SteamEnhancer;
  const W = SE.wishlistModel;
  const PAGE_SIZE = 100;
  const COLLAPSED_KEY = 'se_wl_collapsed';

  // Steam's language names for the store API, from the page's <html lang>.
  const state = {
    steamid: null, items: null, store: new Map(), itad: new Map(), targets: {}, muted: {}, hours: {},
    rows: [], sort: 'priority', dir: 1, shown: PAGE_SIZE,
    filter: { text: '', onSale: false, atLow: false, atTarget: false, maxPrice: null, minDiscount: 0 }
  };
  let els = null;

  SE.onReady(() => SE.safe('wl:init', init));

  async function init() {
    if (!/^\/wishlist\//.test(location.pathname)) return;
    if (!SE.ctx?.settings.enableWishlistExport) return;
    const ssr = document.getElementById('valve-ssr-data')?.textContent || '';
    const steamid = W.ownerSteamId(location.pathname, ssr);
    if (state.steamid === steamid && SE.$('#se-wl-panel')) return;
    state.steamid = steamid;

    insertPanel();
    // The React page is slow to render: judge its root only after a while.
    setTimeout(() => { if (!SE.$('#StoreTemplate')) SE.health.miss('wishlistPanel', 'healthFeatureWishlist'); }, 8000);
    if (!steamid) { setStatus(SE.t('wlNoOwner')); return; }

    setStatus(SE.t('wlLoading'));
    const wl = await SE.api.wishlist(steamid);
    state.items = W.items(wl?.ok ? wl.data : null);
    if (!state.items) { setStatus(SE.t('wlPrivateOrEmpty')); return; }

    const appids = state.items.map((i) => i.appid);
    for (let i = 0; i < appids.length; i += 100) {
      setStatus(SE.t('wlLoadingDetails', Math.min(i + 100, appids.length), appids.length));
      const r = await SE.api.storeItems(appids.slice(i, i + 100), SE.ctx.country, SE.steamLanguage());
      W.storeItems(r?.ok ? r.data : null).forEach((v, k) => state.store.set(k, v));
    }
    state.targets = await getTargets();
    state.muted = await getMuted();
    state.hours = (await chrome.storage.local.get(SE.playtime.KEY))[SE.playtime.KEY] || {};
    rebuild();
    SE.safe('wl:drops', showDrops);

    // Historical lows come second: they need an ITAD key and can take a while
    // on a big wishlist the first time (each lookup is then cached for a day).
    if (SE.ctx.settings.showLowestPrice) {
      setStatus(SE.t('wlLoadingPrices'));
      try {
        const sums = await SE.priceSummaryBatch(appids, SE.ctx.country);
        if (sums === 'needsItadKey') showKeyNotice();
        else if (sums instanceof Map) { state.itad = sums; rebuild(); if (sums.size) showCredit(); }
      } catch (e) {
        SE.warn('wishlist: historical lows failed', e); // the table is still useful without them
      }
    }
    setStatus('');
  }

  function rebuild() {
    state.rows = W.buildRows(state.items, state.store, state.itad, state.targets, currency(), state.hours);
    render();
  }

  // ---- DOM -----------------------------------------------------------------

  function insertPanel() {
    SE.$('#se-wl-panel')?.remove();
    const anchor = SE.$('#StoreTemplate') || document.body;
    const collapsed = localStorageGet(COLLAPSED_KEY) === '1';

    const search = SE.el('input', { type: 'search', class: 'se-input', placeholder: SE.t('wlSearch') });
    search.addEventListener('input', SE.debounce(() => { state.filter.text = search.value; state.shown = PAGE_SIZE; render(); }, 150));

    const sortSel = SE.el('select', { class: 'se-input', 'aria-label': SE.t('wlSortLabel') },
      ...[['priority', 'wlSortPriority'], ['price', 'wlSortPrice'], ['discount', 'wlSortDiscount'],
        ['vsLow', 'wlSortVsLow'], ['low', 'wlSortLow'], ['perHour', 'wlSortPerHour'], ['reviews', 'wlSortReviews'], ['added', 'wlSortAdded'],
        ['released', 'wlSortReleased'], ['name', 'wlSortName']]
        .map(([v, k]) => SE.el('option', { value: v }, SE.t(k))));
    sortSel.addEventListener('change', () => { state.sort = sortSel.value; render(); });
    const dirBtn = SE.el('button', { class: 'se-btn', title: SE.t('wlReverse'), onclick: () => { state.dir *= -1; render(); } }, '⇅');

    const check = (key, label) => {
      const cb = SE.el('input', { type: 'checkbox' });
      cb.addEventListener('change', () => { state.filter[key] = cb.checked; state.shown = PAGE_SIZE; render(); });
      return SE.el('label', { class: 'se-wl-check' }, cb, ' ', SE.t(label));
    };
    const maxPrice = SE.el('input', { type: 'number', min: '0', step: '1', class: 'se-input', style: { width: '80px' }, placeholder: SE.t('wlMaxPrice') });
    maxPrice.addEventListener('input', SE.debounce(() => {
      const v = parseFloat(maxPrice.value);
      state.filter.maxPrice = Number.isFinite(v) ? v : null;
      state.shown = PAGE_SIZE; render();
    }, 200));

    const minDiscount = SE.el('input', { type: 'number', min: '0', max: '100', step: '5', class: 'se-input', style: { width: '90px' }, placeholder: SE.t('wlMinDiscount'), 'aria-label': SE.t('wlMinDiscount') });
    minDiscount.addEventListener('input', SE.debounce(() => {
      const v = parseInt(minDiscount.value, 10);
      state.filter.minDiscount = Number.isFinite(v) && v > 0 ? v : 0;
      state.shown = PAGE_SIZE; render();
    }, 200));
    maxPrice.setAttribute('aria-label', SE.t('wlMaxPrice'));

    const body = SE.el('div', { class: 'se-wl-body', style: { display: collapsed ? 'none' : '' } },
      SE.el('div', { class: 'se-toolbar' },
        search, sortSel, dirBtn,
        check('onSale', 'wlOnSaleOnly'), check('atLow', 'wlAtLowOnly'), check('atTarget', 'wlAtTargetOnly'), maxPrice, minDiscount,
        SE.el('button', { class: 'se-btn', onclick: exportCsv }, SE.t('exportCsv')),
        SE.el('button', { class: 'se-btn', onclick: exportJson }, SE.t('exportJson')),
        SE.el('button', { class: 'se-btn', onclick: copyList }, SE.t('copyAsText'))
      ),
      SE.el('div', { class: 'se-wl-table-wrap' }, SE.el('table', { class: 'se-wl-table' })),
      SE.el('div', { class: 'se-wl-more' })
    );
    const toggle = SE.el('button', { class: 'se-btn se-wl-toggle' }, collapsed ? '▸' : '▾');
    toggle.addEventListener('click', () => {
      const hide = body.style.display !== 'none';
      body.style.display = hide ? 'none' : '';
      toggle.textContent = hide ? '▸' : '▾';
      localStorageSet(COLLAPSED_KEY, hide ? '1' : '0');
    });

    const panel = SE.el('div', { id: 'se-wl-panel', class: 'se-panel se-wl-panel' },
      SE.el('div', { class: 'se-panel-h' }, toggle, ' ', SE.t('wlPanelTitle')),
      SE.el('div', { class: 'se-wl-summary' }),
      SE.el('div', { class: 'se-wl-drops', hidden: true }),
      SE.el('div', { class: 'se-wl-status se-muted', role: 'status', 'aria-live': 'polite' }),
      body
    );
    // Beside the React tree, never inside it: React owns its children and
    // would drop (or fail to hydrate around) a foreign node.
    if (anchor === document.body) anchor.prepend(panel);
    else anchor.parentElement.insertBefore(panel, anchor);
    els = {
      panel, body,
      summary: panel.querySelector('.se-wl-summary'),
      status: panel.querySelector('.se-wl-status'),
      table: panel.querySelector('.se-wl-table'),
      more: panel.querySelector('.se-wl-more')
    };
  }

  function setStatus(text) { if (els) els.status.textContent = text; }

  // What got cheaper since the last time this wishlist was open in this browser. Kept locally, a few wishlists.
  const SEEN_KEY = 'se_wl_seen_v1';
  async function showDrops() {
    const cur = currency();
    const all = (await chrome.storage.local.get([SEEN_KEY]))[SEEN_KEY] || {};
    const prev = all[state.steamid];
    const drops = W.drops(prev, state.rows, cur);
    const box = els.panel.querySelector('.se-wl-drops');
    box.textContent = '';
    if (prev && prev.ts) {
      const since = new Date(prev.ts).toLocaleDateString();
      box.append(SE.el('strong', null, drops.length ? SE.t('wlDropsTitle', drops.length, since) : SE.t('wlDropsNone', since)));
      if (drops.length) {
        box.append(SE.el('ul', null, ...drops.slice(0, 10).map((d) => SE.el('li', null,
          SE.el('a', { href: d.url, target: '_blank', rel: 'noopener' }, d.name), ' ',
          SE.el('span', { class: 'se-muted' }, `${money(d.was)} → `), money(d.now), ' ', SE.tag(`-${d.pct}%`, 'good')))));
      }
      box.hidden = false;
    }
    await SE.updateLocal(SEEN_KEY, (stored) => {
      const now = { ...(stored || {}), [state.steamid]: W.snapshot(state.rows, cur, Date.now(), prev) };
      return Object.fromEntries(Object.entries(now).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0)).slice(0, 5));
    }).catch((e) => SE.warn('wishlist snapshot not saved', e));
  }

  const currency = () => SE.currency.forCountry(SE.ctx.country);
  const money = (v) => (v == null ? '—' : SE.formatMoney(v, currency()));

  function render() {
    if (!els) return;
    const s = W.summary(state.rows);
    els.summary.textContent = '';
    els.summary.append(
      SE.t('wlSummary', s.count, money(s.total), money(s.totalRegular)),
      ' · ', SE.tag(SE.t('wlOnSale', s.onSale), 'wish'),
      ' ', SE.tag(SE.t('wlAtLow', s.atLow), 'good'),
      s.atTarget ? ' ' : '', s.atTarget ? SE.tag(SE.t('wlAtTarget', s.atTarget), 'good') : ''
    );

    const visible = W.sortRows(W.filterRows(state.rows, state.filter), state.sort, state.dir);
    const table = els.table;
    table.textContent = '';
    table.appendChild(SE.el('tr', null,
      ...['wlColGame', 'wlColPrice', 'wlColDiscount', 'wlColLow', 'wlColVsLow', 'wlColPerHour', 'wlColReviews', 'wlColDeck', 'wlColTarget', 'wlColAdded']
        .map((k) => SE.el('th', null, SE.t(k)))));
    for (const r of visible.slice(0, state.shown)) table.appendChild(renderRow(r));
    if (!visible.length) table.appendChild(SE.el('tr', null, SE.el('td', { colspan: '10', class: 'se-muted' }, SE.t('wlNoMatches'))));

    els.more.textContent = '';
    if (visible.length > state.shown) {
      els.more.append(
        SE.el('span', { class: 'se-muted' }, SE.t('wlShowing', state.shown, visible.length) + ' '),
        SE.el('button', { class: 'se-btn', onclick: () => { state.shown += PAGE_SIZE; render(); } },
          SE.t('wlShowMore', Math.min(PAGE_SIZE, visible.length - state.shown)))
      );
    }
  }

  function renderRow(r) {
    const deck = SE.deckLabel(r.deck);
    const target = SE.el('input', {
      type: 'number', step: '0.01', min: '0', class: 'se-input', style: { width: '80px' },
      placeholder: SE.t('alertMeAtPlaceholder')
    });
    target.value = r.target != null ? String(r.target) : '';
    target.addEventListener('change', async () => {
      const v = parseFloat(target.value);
      state.targets = await setTarget(r.appid, SE.targets.make(v, currency()));
      rebuild();
    });
    // Mute: no alerts of any kind (deal, near-low, price target) for this game.
    const muted = !!state.muted[r.appid];
    const muteBtn = SE.el('button', {
      class: 'se-btn se-mute', 'aria-pressed': String(muted), title: SE.t(muted ? 'unmuteAlerts' : 'muteAlerts'),
      onclick: async () => { state.muted = await setMuted(r.appid, !muted); render(); }
    }, muted ? '🔕' : '🔔');
    const tr = SE.el('tr', { class: r.atTarget ? 'se-wl-hit' : '' },
      SE.el('td', null, SE.el('a', { href: r.url, class: 'se-link' }, r.name)),
      SE.el('td', null, r.price == null ? '—' : (r.price === 0 ? SE.t('wlFree') : money(r.price))),
      SE.el('td', null, r.discount ? SE.tag(`-${r.discount}%`, 'good') : ''),
      SE.el('td', null, money(r.low)),
      SE.el('td', null, r.vsLow == null ? '—' : (r.atLow ? SE.tag(SE.t('wlLowNow'), 'good') : `+${r.vsLow}%`)),
      SE.el('td', { title: r.hours == null ? SE.t('wlPerHourUnknown') : SE.t(r.hoursSrc === 'own' ? 'perHourOwn' : 'perHourReviewsShort', r.hours) },
        r.perHour == null ? '—' : money(r.perHour)),
      SE.el('td', null, r.reviewPct == null ? '—' : `${r.reviewPct}%`),
      SE.el('td', null, deck ? SE.tag(SE.t(deck[0]), deck[1]) : ''),
      SE.el('td', null, target, ' ', muteBtn, r.targetPaused ? SE.el('div', { class: 'se-desk-warn' }, SE.t('targetPaused', r.targetCurrency)) : null),
      SE.el('td', null, r.added ? new Date(r.added * 1000).toISOString().slice(0, 10) : '')
    );
    return tr;
  }

  function showCredit() {
    if (!els || els.panel.querySelector('.se-wl-credit')) return;
    els.more.after(SE.el('div', { class: 'se-row se-muted se-wl-credit' }, SE.itadCredit()));
  }
  function showKeyNotice() {
    if (!els || els.panel.querySelector('#se-itad-key-notice')) return;
    els.status.after(SE.el('div', { id: 'se-itad-key-notice', class: 'se-row' },
      SE.el('span', { class: 'se-muted' }, SE.t('needsItadKeyMsg') + ' '),
      SE.el('a', {
        href: 'javascript:void 0', class: 'se-link',
        onclick: (e) => { e.preventDefault(); SE.bg({ type: 'openOptions' }); }
      }, SE.t('openOptionsLink'))
    ));
  }

  // ---- export --------------------------------------------------------------

  const currentRows = () => W.sortRows(W.filterRows(state.rows, state.filter), state.sort, state.dir);

  function download(name, content, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function exportCsv() { download('steam-wishlist.csv', W.toCsv(currentRows()), 'text/csv'); }
  function exportJson() { download('steam-wishlist.json', JSON.stringify(currentRows(), null, 2), 'application/json'); }
  function copyList() {
    const text = currentRows().map((r) => `- ${r.name} (${r.price == null ? '—' : money(r.price)})`).join('\n');
    navigator.clipboard.writeText(text).then(() => setStatus(SE.t('copiedToClipboard')));
  }

  // ---- storage -------------------------------------------------------------

  // Shared with the store-page "alert me at" field and the background price-alert alarm.
  function getTargets() {
    return new Promise((r) => chrome.storage.local.get(['se_wishlist_targets'], (d) => r(d.se_wishlist_targets || {})));
  }
  async function setTarget(appid, v) {
    const cur = await getTargets();
    if (v == null) delete cur[appid]; else cur[appid] = v;
    await new Promise((r) => chrome.storage.local.set({ se_wishlist_targets: cur }, r));
    return cur;
  }

  // Games muted in this panel; read by the background alerts (service worker).
  function getMuted() {
    return new Promise((r) => chrome.storage.local.get(['se_alert_muted'], (d) => r(d.se_alert_muted || {})));
  }
  async function setMuted(appid, on) {
    const cur = await getMuted();
    if (on) cur[appid] = true; else delete cur[appid];
    await new Promise((r) => chrome.storage.local.set({ se_alert_muted: cur }, r));
    return cur;
  }

  function localStorageGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch {} }
})();
