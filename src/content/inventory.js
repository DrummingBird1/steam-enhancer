(function () {
  'use strict';
  const SE = window.SteamEnhancer;

  SE.onReady(() => init());

  let cachedItems = null;
  let cachedFor = null;
  let cachedOwnerId = null;
  let cachedIsMine = false;
  let loaded = { complete: true, total: null }; // Steam loads a big inventory in parts

  async function init() {
    if (!SE.ctx?.settings.enableInventoryTools) return;
    SE.safe('inv:toolbar', insertToolbar);
    // Guard the polling loops so SPA re-ready doesn't stack duplicate intervals.
    if (SE.once('inv:intervals')) {
      setInterval(() => SE.safe('inv:selected', decorateSelected), 1000);
      SE.safe('inv:hoverPrice', priceOnHover);
      setInterval(() => SE.safe('inv:selOverlay', renderSelectionOverlays), 1500);
    }
  }

  function insertToolbar(tries = 0) {
    if (SE.$('#se-inv-toolbar')) return;
    const anchor = SE.$('#inventory_pagecontrols') || SE.$('#tabcontent_inventory') || SE.$('#inventories');
    if (!anchor) {
      // The game tabs are there but none of the places we attach to: Steam
      // changed the page. (A private inventory has no tabs, so stays quiet.)
      if (tries < 4) setTimeout(() => SE.safe('inv:toolbar', () => insertToolbar(tries + 1)), 1500);
      else if (SE.$('.games_list_tab')) SE.health.miss('inventoryToolbar', 'healthFeatureInventory');
      return;
    }
    const showSortGroup = SE.ctx?.settings.showTileSortGroup;
    const showDesk = SE.ctx?.settings.enableQuickSell;
    const bar = SE.el('div', { id: 'se-inv-toolbar', class: 'se-toolbar' },
      SE.el('button', { class: 'se-btn', id: 'se-inv-value', onclick: toggleValue }, SE.t('estimateValue')),
      SE.el('button', { class: 'se-btn', onclick: pricePage }, SE.t('pricePageBtn')),
      SE.el('button', { class: 'se-btn', onclick: showValueHistory }, SE.t('valueHistoryBtn')),
      SE.el('button', { class: 'se-btn', onclick: findDuplicates }, SE.t('findDuplicates')),
      SE.el('button', { class: 'se-btn', onclick: selectDuplicatesUI }, SE.t('markDuplicates')),
      SE.el('button', { class: 'se-btn', onclick: cardSetProgress }, SE.t('cardSetProgress')),
      showSortGroup ? SE.el('button', { class: 'se-btn', onclick: sortTilesByValue }, SE.t('sortByValueBtn')) : null,
      showSortGroup ? SE.el('button', { class: 'se-btn', onclick: groupTilesByType }, SE.t('groupByTypeBtn')) : null,
      showSortGroup ? SE.el('button', { class: 'se-btn', onclick: rarityBreakdown }, SE.t('rarityBreakdownBtn')) : null,
      showDesk ? SE.el('label', { class: 'se-label', title: SE.t('keepNTitle') }, SE.t('keepNLabel'), ' ',
        SE.el('input', { type: 'number', id: 'se-inv-keep', class: 'se-input', min: '0', value: '1', style: { width: '52px' } })) : null,
      showDesk ? SE.el('button', { class: 'se-btn', onclick: selectSpares }, SE.t('selectSparesBtn')) : null,
      showDesk ? SE.el('button', { class: 'se-btn', id: 'se-inv-selmode', 'aria-pressed': 'false', onclick: toggleSelectMode }, SE.t('selectItemsBtn')) : null,
      showDesk ? SE.el('button', { class: 'se-btn', id: 'se-inv-desk', onclick: openDesk }, SE.t('deskOpenBtn')) : null,
      SE.el('button', { class: 'se-btn', onclick: openBoosterCreator }, SE.t('boosterPackCreator')),
      SE.el('button', { class: 'se-btn', onclick: stickerHelper }, SE.t('cs2StickerBtn')),
      SE.el('button', { class: 'se-btn', onclick: exportInventory }, SE.t('exportJsonBtn')),
      SE.el('input', { type: 'search', id: 'se-inv-filter', placeholder: SE.t('filterByName'), class: 'se-input' }),
      SE.el('span', { id: 'se-inv-out', class: 'se-muted', role: 'status', 'aria-live': 'polite' }, '')
    );
    anchor.parentElement?.insertBefore(bar, anchor);
    SE.$('#se-inv-filter').addEventListener('input', SE.debounce(async (e) => {
      const q = e.target.value.toLowerCase().trim();
      const items = q ? await getItems() : null;
      for (const tile of SE.$$('.itemHolder')) {
        if (!assetIdFromTile(tile)) continue; // empty slot
        const name = ((items && itemForTile(tile, items)?.name) || '').toLowerCase();
        tile.style.display = (!q || name.includes(q)) ? '' : 'none';
      }
    }, 150));
  }

  function tileContainer() {
    const anyTile = SE.$('.itemHolder, .inventory_item_link');
    return anyTile?.parentElement || null;
  }

  function assetIdFromTile(tile) {
    // Steam inventory tile ids look like "160_2_10995123456" (appid_contextid_assetid),
    // on the tile itself or on the .item inside an .itemHolder.
    return SE.assetIdFromTileId(tile.id || tile.querySelector('.item')?.id);
  }

  // The item behind a tile, by asset id. (Tile images used to carry the item
  // name as alt text; they don't any more, so names can't be matched.)
  function itemForTile(tile, items) {
    const id = assetIdFromTile(tile);
    if (indexed.items !== items) indexed = { items, byId: new Map(items.map((i) => [String(i.id), i])) };
    return id ? indexed.byId.get(id) || null : null;
  }
  let indexed = { items: null, byId: null };

  // The item-detail pane Steam is showing: it alternates between #iteminfo0
  // and #iteminfo1 and hides the other one. The pane's content is now React,
  // with the item name in its <h1>.
  function visibleInfoPane() {
    return [SE.$('#iteminfo0'), SE.$('#iteminfo1')].find((p) => p && p.offsetParent !== null)
      || SE.$('.inventory_iteminfo.activeInfo');
  }
  const paneItemName = (pane) =>
    (pane.querySelector('h1')?.textContent || pane.querySelector('.hover_item_name')?.textContent || '').trim();

  async function getItems(force = false) {
    // Switching games (#730 → #753) is only a hash change: the items read
    // before belong to the previous game's inventory.
    if (cachedItems && !force && loaded.complete && cachedFor === location.hash) return cachedItems;
    // Each item carries its own contextid (Steam items are context 6, not 2) —
    // see inventoryItems in page-bridge.js.
    const at = location.hash;
    const r = await SE.pageCall('inventoryItems', { all: force }, force ? 25_000 : undefined);
    if (at !== location.hash) return null; // another game was opened meanwhile
    if (r?.ok && r.result) {
      cachedItems = r.result.items;
      loaded = { complete: r.result.complete, total: r.result.total };
      cachedFor = location.hash;
      cachedOwnerId = r.result.owner || null;
      cachedIsMine = !!r.result.owner && r.result.owner === r.result.viewer;
    } else {
      cachedItems = null;
    }
    return cachedItems;
  }

  const partNote = () => (loaded.complete ? '' : ` ${SE.t('invPartLoaded', cachedItems?.length || 0, loaded.total ?? '?')}`);

  // Prices every marketable item, one name at a time, and says how far it got: "known value X, 37 of 412 priced".
  // The sum is only of prices Steam gave; nothing is extrapolated. The same button stops and continues.
  let run = null; // { key, items, names, prices, on }
  let valueAsked = 0;
  async function toggleValue() {
    if (run?.on && valueKey() === run.key) { run.on = false; return; }
    const out = SE.$('#se-inv-out'), btn = SE.$('#se-inv-value');
    const asked = ++valueAsked;
    const items = await getItems(true);
    if (asked !== valueAsked) return; // pressed again meanwhile
    if (!items) { out.textContent = SE.t('invReadFailed'); return; }
    const key = valueKey();
    const marketable = items.filter((i) => i.marketable && i.market_hash_name);
    if (!marketable.length) { out.textContent = SE.t('invNoMarketable'); return; }
    // Continue a run that was stopped; a finished one starts over, or its old prices would be saved as today's value.
    const unfinished = run?.key === key && run.names.some(([k]) => !run.prices.has(k));
    const old = unfinished ? run.prices : new Map();
    const whole = loaded.complete, part = partNote();
    const wallet = await SE.walletCurrency();
    if (asked !== valueAsked || valueKey() !== key) return;
    const me = run = { key, items: marketable, names: [...new Map(marketable.map((i) => [i.appid + ':' + i.market_hash_name, i])).entries()], prices: old, on: true };
    const current = () => run === me && valueKey() === key; // still this inventory, still this run
    btn.textContent = SE.t('stopWord');
    let note = '';
    for (const [k, it] of me.names) {
      if (!me.on || !current()) break;
      if (me.prices.has(k)) continue;
      const p = await SE.api.marketPriceOverview(it.appid, it.market_hash_name, 'US', wallet.id, { priority: 'visible' });
      if (!current()) break;
      if (p?.rateLimited) { note = SE.t('steamBusy', retryTime(p)); break; }
      if (p?.ok && p.data && typeof p.data === 'object') me.prices.set(k, SE.parsePrice(p.data.median_price || p.data.lowest_price));
      report();
    }
    me.on = false;
    // Another game is open: its page must not get this one's total.
    if (!current()) { if (run === me) { btn.textContent = SE.t('estimateValue'); out.textContent = ''; } return; }
    const c = report();
    btn.textContent = SE.t(c.asked < me.names.length ? 'continueWord' : 'estimateValue');
    if (note) out.append(' ', note);
    if (whole && me.names.every(([k]) => me.prices.has(k)) && c.priced) SE.safe('inv:valueSnapshot', () => recordValueSnapshot(key, c, wallet.iso));

    function report() {
      let value = 0, priced = 0;
      for (const i of me.items) {
        const v = me.prices.get(i.appid + ':' + i.market_hash_name);
        if (v > 0 && i.amount != null) { value += v * i.amount; priced++; }
      }
      out.textContent = SE.t('invValueKnown', SE.formatMoney(value, wallet.iso), priced, me.items.length) + part;
      return { value, priced, total: me.items.length, asked: me.prices.size };
    }
  }
  const retryTime = (r) => new Date(r?.retryAt || Date.now() + 60_000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  async function findDuplicates() {
    const items = await getItems();
    if (!items) return;
    const map = new Map();
    for (const it of items) {
      const k = it.market_hash_name || it.name;
      if (!k) continue;
      map.set(k, (map.get(k) || 0) + (it.amount || 1));
    }
    const dups = [...map.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 25);
    const out = SE.$('#se-inv-out');
    out.innerHTML = '';
    if (!dups.length) { out.textContent = SE.t('invNoDuplicates'); return; }
    dups.forEach(([k, n]) => out.appendChild(SE.el('div', null, `${n}× ${k}`)));
  }

  async function selectDuplicatesUI() {
    const items = await getItems();
    if (!items) return;
    const counts = new Map();
    items.forEach(it => {
      const k = it.market_hash_name || it.name;
      if (k) counts.set(k, (counts.get(k) || 0) + 1);
    });
    let marked = 0;
    for (const tile of SE.$$('.itemHolder')) {
      const it = itemForTile(tile, items);
      const name = it && (it.market_hash_name || it.name);
      if (name && counts.get(name) > 1) {
        tile.style.outline = '2px solid #b07a1f';
        marked++;
      }
    }
    SE.$('#se-inv-out').textContent = SE.t('invMarkedDuplicates', marked);
  }

  async function cardSetProgress() {
    const items = await getItems();
    if (!items) return;
    const cards = items.filter(i => (i.tags || []).some(t => /trading card/i.test(t.name)));
    const byGame = new Map();
    for (const c of cards) {
      const game = (c.tags || []).find(t => !/trading card|foil|series/i.test(t.name))?.name || c.market_hash_name?.split(' - ')[0] || 'Unknown';
      const entry = byGame.get(game) || { unique: new Set(), total: 0 };
      entry.unique.add(c.market_hash_name);
      entry.total += (c.amount || 1);
      byGame.set(game, entry);
    }
    const out = SE.$('#se-inv-out');
    out.innerHTML = '';
    if (!byGame.size) { out.textContent = SE.t('invNoCards'); return; }
    [...byGame.entries()].slice(0, 12).forEach(([game, info]) => {
      out.appendChild(SE.el('div', null, `${game}: ${info.unique.size} unique (${info.total} total)`));
    });
  }

  // --- Sort / group tiles -------------------------------------------------

  async function sortTilesByValue() {
    const out = SE.$('#se-inv-out');
    const container = tileContainer();
    if (!container) { out.textContent = SE.t('invNoTiles'); return; }
    const items = await getItems();
    if (!items) { out.textContent = SE.t('invReadFailed'); return; }
    out.textContent = SE.t('invPricingForSort');
    const tiles = SE.$$('.itemHolder').filter((t) => assetIdFromTile(t)).slice(0, 60);
    const valueCache = new Map();
    let limited = null, priced = 0;
    for (const tile of tiles) {
      const it = itemForTile(tile, items);
      let val = null;
      if (it?.marketable && it.market_hash_name) {
        const key = it.appid + ':' + it.market_hash_name;
        val = valueCache.get(key);
        if (val === undefined) {
          const p = limited ? null : await SE.api.marketPriceOverview(it.appid, it.market_hash_name);
          if (p?.rateLimited) limited = p;
          val = SE.parsePrice(p?.data?.median_price || p?.data?.lowest_price);
          valueCache.set(key, val);
        }
      }
      // A stack is worth all its copies.
      const worth = val != null && it.amount != null ? val * it.amount : null;
      tile.dataset.seValue = worth == null ? '' : String(worth);
      if (worth != null) priced++;
    }
    const sorted = tiles.slice().sort((a, b) => (+b.dataset.seValue || 0) - (+a.dataset.seValue || 0));
    container.prepend(...sorted);
    out.textContent = SE.t('invSorted', sorted.length, priced);
    if (limited) out.append(' ', SE.t('steamBusy', retryTime(limited)));
  }

  async function groupTilesByType() {
    const out = SE.$('#se-inv-out');
    const container = tileContainer();
    if (!container) { out.textContent = SE.t('invNoTiles'); return; }
    const items = await getItems();
    if (!items) { out.textContent = SE.t('invReadFailed'); return; }
    const groupOf = (it) => it?.tags?.find(t => t.category === 'Type')?.name
      || it?.tags?.[0]?.name
      || 'Other';

    const tiles = SE.$$('.itemHolder').filter((t) => assetIdFromTile(t));
    const groups = new Map();
    for (const tile of tiles) {
      const group = groupOf(itemForTile(tile, items));
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(tile);
    }
    [...groups.keys()].sort().forEach(g => groups.get(g).forEach(t => container.appendChild(t)));
    out.textContent = SE.t('invGrouped', tiles.length, groups.size, [...groups.keys()].slice(0, 6).join(', ') + (groups.size > 6 ? '…' : ''));
  }

  // Report-only (doesn't reorder tiles): counts items by Rarity/Quality tag
  // category — the categories CS2/TF2/Dota use for wear tiers, rarities, etc.
  async function rarityBreakdown() {
    const out = SE.$('#se-inv-out');
    const items = await getItems();
    if (!items) { out.textContent = SE.t('invReadFailed'); return; }
    const counts = new Map();
    for (const it of items) {
      const tier = it.tags?.find(t => t.category === 'Rarity' || t.category === 'Quality')?.name || 'Unknown';
      counts.set(tier, (counts.get(tier) || 0) + (it.amount || 1));
    }
    out.innerHTML = '';
    if (!counts.size) { out.textContent = SE.t('invNoRarity'); return; }
    [...counts.entries()].sort((a, b) => b[1] - a[1]).forEach(([tier, n]) => {
      out.appendChild(SE.el('div', null, `${tier}: ${n}`));
    });
  }

  // --- Manual multi-select for listing ------------------------------------

  let selectMode = false;
  const selectedIds = new Set();
  const spare = new Map(); // asset id → spare copies in that stack, from "keep N"

  function toggleSelectMode() {
    selectMode = !selectMode;
    const btn = SE.$('#se-inv-selmode');
    btn?.setAttribute('aria-pressed', String(selectMode));
    if (btn) btn.textContent = selectMode ? SE.t('selectingBtn') : SE.t('selectItemsBtn');
    if (!selectMode) SE.$$('.se-select-checkbox').forEach(cb => cb.remove());
    else renderSelectionOverlays();
    SE.$('#se-inv-out').textContent = selectMode ? SE.t('invSelectionOn', selectedIds.size) : '';
  }

  function renderSelectionOverlays() {
    if (!selectMode) return;
    for (const tile of SE.$$('.itemHolder, .inventory_item_link')) {
      if (tile.querySelector('.se-select-checkbox')) continue;
      const assetid = assetIdFromTile(tile);
      if (!assetid) continue;
      tile.style.position = tile.style.position || 'relative';
      tile.appendChild(SE.el('input', {
        type: 'checkbox', class: 'se-select-checkbox', 'aria-label': `${SE.t('selectItemsBtn')}: ${(tile.textContent || assetid).trim().slice(0, 80)}`,
        checked: selectedIds.has(assetid),
        onclick: (e) => {
          e.stopPropagation();
          spare.delete(assetid);
          if (e.target.checked) selectedIds.add(assetid); else selectedIds.delete(assetid);
          const out = SE.$('#se-inv-out');
          if (out) out.textContent = SE.t('invSelectionOn', selectedIds.size);
        }
      }));
    }
  }

  // Ticks the copies beyond the first N of each item. Only ticks: the desk opens when you press its button.
  async function selectSpares() {
    const out = SE.$('#se-inv-out');
    const items = await getItems(true);
    if (!items) { out.textContent = SE.t('invReadFailed'); return; }
    const keep = Math.max(0, Math.floor(Number(SE.$('#se-inv-keep')?.value) || 0));
    selectedIds.clear();
    spare.clear();
    for (const { item, amount } of SE.marketMath.selectForListing(items.filter((i) => i.marketable && i.market_hash_name && i.id), keep)) { selectedIds.add(String(item.id)); spare.set(String(item.id), amount); }
    SE.$$('.se-select-checkbox').forEach((cb) => cb.remove());
    if (!selectMode) toggleSelectMode(); else renderSelectionOverlays();
    out.textContent = SE.t('invSelectionOn', selectedIds.size);
  }

  async function openDesk() {
    const out = SE.$('#se-inv-out');
    if (!selectedIds.size) { out.textContent = SE.t('invNoneSelected'); return; }
    const items = await getItems(true);
    if (!items) { out.textContent = SE.t('invReadFailed'); return; }
    if (!cachedIsMine) { out.textContent = SE.t('deskNotYours'); return; }
    const chosen = items.filter((i) => selectedIds.has(String(i.id)) && i.marketable && i.market_hash_name).map((i) => ({ ...i, want: spare.get(String(i.id)) }));
    if (!chosen.length) { out.textContent = SE.t('invNoneMarketableSelected'); return; }
    const skipped = selectedIds.size - chosen.length;
    SE.sellDesk.open(chosen, { anchor: SE.$('#se-inv-toolbar'), notice: skipped ? SE.t('deskSkipped', skipped) : null });
  }

  // --- Value-over-time -----------------------------------------------------

  const VALUE_HISTORY_KEY = 'se_inventory_value_history_v1';

  // The game whose inventory is open: the address hash, else the selected tab.
  const currentGameId = () => SE.appidFromInventoryHash(location.hash)
    || SE.$('.games_list_tab.active')?.id.match(/inventory_link_(\d+)/)?.[1] || null;
  // One value history per inventory (profile + game): the estimate covers the
  // game that is open, so one shared history mixed games together. (Up to
  // 1.5.x the key was the profile alone; those snapshots are left as they are.)
  const valueKey = () => `${location.pathname}|${currentGameId() || ''}`;

  async function recordValueSnapshot(key, c, currency) {
    const all = await new Promise((r) => chrome.storage.local.get([VALUE_HISTORY_KEY], (d) => r(d[VALUE_HISTORY_KEY] || {})));
    const list = [...(all[key] || []), { ts: Date.now(), v: c.value, priced: c.priced, total: c.total, currency }].slice(-30);
    all[key] = list;
    chrome.storage.local.set({ [VALUE_HISTORY_KEY]: all });
  }

  async function showValueHistory() {
    const out = SE.$('#se-inv-out');
    const key = valueKey();
    const all = await new Promise((r) => chrome.storage.local.get([VALUE_HISTORY_KEY], (d) => r(d[VALUE_HISTORY_KEY] || {})));
    // Until 1.6.1 a snapshot was a guess from 25 items. Those stay stored but aren't mixed with real sums.
    const wallet = await SE.walletCurrency();
    const list = (all[key] || []).filter((p) => p.priced && p.currency === wallet.iso);
    out.innerHTML = '';
    if (list.length < 2) { out.textContent = SE.t('invFewSnapshots', list.length); return; }
    out.appendChild(SE.priceChart(list.map(p => ({ t: p.ts, v: p.v })), { currency: wallet.iso, step: false }));
    out.appendChild(SE.el('div', { class: 'se-muted' }, SE.t('invSnapshotsRecorded', list.length)));
  }

  function openBoosterCreator() {
    window.open('https://steamcommunity.com/tradingcards/boostercreator/', '_blank');
  }
  async function stickerHelper() {
    const items = [...new Set((await getItems() || []).map((i) => i.market_hash_name || i.name)
      .filter((n) => n && /\bSticker\b/i.test(n)))];
    const out = SE.$('#se-inv-out');
    if (!items.length) { out.textContent = SE.t('invNoStickers'); return; }
    out.innerHTML = '';
    items.slice(0, 12).forEach(name => {
      out.appendChild(SE.el('div', null,
        SE.el('a', { href: `https://steamcommunity.com/market/listings/730/${encodeURIComponent(name)}`, target: '_blank', rel: 'noopener', class: 'se-link' }, name)
      ));
    });
  }

  // A button under the open item that takes it to the desk.
  async function addDeskButton(sel, stamp, it0) {
    if (!it0?.marketable || !it0.market_hash_name || sel.querySelector('.se-desk-one')) return;
    const items = await getItems();
    if (sel.dataset.seDone !== stamp || !cachedIsMine || !items?.some((i) => String(i.id) === it0.id)) return;
    sel.appendChild(SE.el('button', {
      class: 'se-btn se-desk-one se-inv-added',
      onclick: async () => {
        // The item open now, by its own id: another copy with the same name is a different item.
        const cur = (await SE.pageCall('selectedItem'))?.result;
        const item = (await getItems(true))?.find((i) => String(i.id) === cur?.id);
        if (!item || cur.id !== it0.id) { SE.$('#se-inv-out').textContent = SE.t('deskSelectionChanged'); return; }
        SE.sellDesk.open([item], { anchor: SE.$('#se-inv-toolbar') });
      }
    }, SE.t('deskOneBtn')));
  }

  async function exportInventory() {
    const items = await getItems(true);
    if (!items) return alert(SE.t('invReadFailed'));
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'steam-inventory.json'; a.click();
  }

  // Tile prices only when asked: rest on an item for a moment, focus it, or press "Price this page". (Up to 1.6.1
  // every visible tile was priced by itself, which spent Steam's request limit on prices nobody looked at.)
  function priceOnHover() {
    let timer = null;
    const ask = (e) => {
      const tile = e.target.closest?.('.itemHolder');
      clearTimeout(timer);
      if (tile && !tile.dataset.sePriced) timer = setTimeout(() => SE.safe('inv:tile', () => priceTile(tile, 'click')), 400);
    };
    document.addEventListener('mouseover', ask);
    document.addEventListener('focusin', ask);
  }
  async function pricePage() {
    const out = SE.$('#se-inv-out');
    const tiles = SE.$$('.itemHolder:not([data-se-priced])').filter((t) => t.offsetParent !== null && assetIdFromTile(t)).slice(0, 25);
    let done = 0;
    for (const tile of tiles) {
      out.textContent = SE.t('pricingPage', done, tiles.length);
      const r = await priceTile(tile, 'visible');
      if (r?.rateLimited) { out.textContent = SE.t('steamBusy', retryTime(r)); return; }
      done++;
    }
    out.textContent = SE.t('pricingPage', done, tiles.length);
  }
  async function priceTile(tile, priority) {
    const it = itemForTile(tile, (await getItems()) || []);
    if (!it?.marketable || !it.market_hash_name || tile.dataset.sePriced) return null;
    tile.dataset.sePriced = 'asking';
    const p = await SE.api.marketPriceOverview(it.appid, it.market_hash_name, 'US', undefined, { priority });
    const v = p?.data?.median_price || p?.data?.lowest_price;
    // No answer isn't "priced": the next hover asks again.
    if (!p?.ok || !p.data || typeof p.data !== 'object') { delete tile.dataset.sePriced; return p; }
    tile.dataset.sePriced = '1';
    tile.style.position = 'relative';
    tile.appendChild(SE.el('div', { class: 'se-tile-price' }, v || SE.t('deskUnknown')));
    return p;
  }

  // A private note per item name (all copies), kept in this browser only.
  async function addItemNote(sel, stamp, key) {
    const saved = await SE.itemNotes.get(key);
    if (sel.dataset.seDone !== stamp) return; // another item was selected meanwhile
    const box = SE.el('textarea', {
      class: 'se-input se-inv-added se-item-note', rows: '2', maxlength: '300',
      placeholder: SE.t('itemNotePlaceholder'), 'aria-label': SE.t('itemNotePlaceholder')
    });
    box.value = saved || '';
    box.addEventListener('input', SE.debounce(() => SE.itemNotes.set(key, box.value), 500));
    sel.appendChild(box);
  }

  async function decorateSelected() {
    const sel = visibleInfoPane();
    if (!sel) return;
    // Which copy is open is part of it: the next one can have the same name.
    const selected = (await SE.pageCall('selectedItem'))?.result;
    const stamp = `${sel.id}|${paneItemName(sel)}|${selected?.id || ''}`;
    if (sel.dataset.seDone === stamp) return;
    sel.dataset.seDone = stamp;
    // Steam alternates between two info panes and refills them in place, so
    // the buttons added for the item shown here before are still in it — and
    // the desk button would open THAT item. Start clean.
    sel.querySelectorAll('.se-inv-added').forEach((n) => n.remove());

    const name = paneItemName(sel);
    if (!name) return;
    // The hash is "#730" or "#753_6" (game, context), and empty on first load,
    // when the selected game tab says it; older pages used
    // "#inventory_<steamid>_<appid>".
    const appid = currentGameId()
      || sel.querySelector('a[href*="/market/listings/"]')?.href.match(/listings\/(\d+)\//)?.[1];
    if (!appid) return;
    // The market page is keyed by market_hash_name, which can differ from the
    // display name (CS2 wear, item renames).
    const hashName = (selected?.name === name && selected.market_hash_name) || name;
    sel.appendChild(SE.el('a', {
      class: 'se-btn se-quicksell se-inv-added',
      href: `https://steamcommunity.com/market/listings/${appid}/${encodeURIComponent(hashName)}`,
      target: '_blank', rel: 'noopener'
    }, SE.t('viewOnMarket')));
    SE.safe('inv:note', () => addItemNote(sel, stamp, `${appid}:${hashName}`));
    if (SE.ctx?.settings.enableQuickSell) SE.safe('inv:desk', () => addDeskButton(sel, stamp, selected));

    // CSGO-specific inspect link / float lookup helper. Prefer the exact
    // per-item inspect link (Steam embeds one per asset) so CSFloat opens the
    // precise item rather than a generic name search.
    if (appid === '730') {
      // The selected asset itself — several items can share a name.
      const items = await getItems();
      if (sel.dataset.seDone !== stamp) return; // another item was opened meanwhile
      const it = items?.find(x => String(x.id) === String(selected?.id));
      const inspectAction = it?.actions?.find(a => /inspect/i.test(a.name || ''));
      if (inspectAction?.link && cachedOwnerId && it?.id) {
        const inspectLink = inspectAction.link
          .replace('%owner_steamid%', cachedOwnerId)
          .replace('%assetid%', it.id);
        sel.appendChild(SE.el('a', {
          class: 'se-btn se-inv-added',
          href: `https://csfloat.com/checkout/inspect?url=${encodeURIComponent(inspectLink)}`,
          target: '_blank', rel: 'noopener'
        }, 'CSFloat (this exact item)'));
      } else {
        sel.appendChild(SE.el('a', {
          class: 'se-btn se-inv-added',
          href: `https://csfloat.com/search?market_hash_name=${encodeURIComponent(name)}`,
          target: '_blank', rel: 'noopener'
        }, 'CSFloat'));
      }
    }

    // Backpack.tf for TF2.
    if (appid === '440') {
      sel.appendChild(SE.el('a', {
        class: 'se-btn se-inv-added',
        href: `https://backpack.tf/stats/Unique/${encodeURIComponent(name)}/Tradable/Craftable`,
        target: '_blank', rel: 'noopener'
      }, 'Backpack.tf'));
    }
  }
})();
