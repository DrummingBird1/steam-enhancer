(function () {
  'use strict';
  const SE = window.SteamEnhancer;

  SE.onReady(() => init());

  async function init() {
    if (!/\/games\/?(\?|$)/.test(location.pathname)) return;
    SE.safe('lib:toolbar', insertToolbar);
    // se-ready already re-fires on SPA navigation (common.js), so no extra watcher needed.
  }

  function insertToolbar(tries = 0) {
    if (SE.$('#se-library-toolbar')) return;
    const games = readGames();
    if (!games.length && reactGameIds().length) { insertReactBarWhenLoaded(); return; }
    // The list renders after load; give up after ~10 s (private or empty
    // library, or markup we don't recognize) instead of polling forever.
    if (!games.length) { if (tries < 20) setTimeout(() => insertToolbar(tries + 1), 500); return; }
    const anchor = SE.$('.profile_small_header_text') || SE.$('#mainContents') || document.body;
    const showValue = SE.ctx?.settings.showLibraryValue;
    const bar = SE.el('div', { id: 'se-library-toolbar', class: 'se-toolbar' },
      SE.el('span', { class: 'se-label' }, `${SE.t('libraryWord')}: ${games.length} ${SE.t('gamesWord')}`),
      SE.el('button', { class: 'se-btn', onclick: () => sort('playtime', 'desc') }, SE.t('sortPlaytimeDesc')),
      SE.el('button', { class: 'se-btn', onclick: () => sort('playtime', 'asc') }, SE.t('neverPlayedFirst')),
      SE.el('button', { class: 'se-btn', onclick: () => sort('name', 'asc') }, SE.t('sortAZ')),
      SE.el('button', { class: 'se-btn', onclick: filterUnplayed }, SE.t('showUnplayedOnly')),
      SE.el('button', { class: 'se-btn', onclick: clearFilters }, SE.t('resetWord')),
      showValue ? SE.el('button', { class: 'se-btn', id: 'se-library-value', onclick: () => estimateLibraryValue() }, SE.t('estimateLibraryValue')) : null,
      SE.el('span', { id: 'se-library-out', class: 'se-muted', role: 'status', 'aria-live': 'polite' }, '')
    );
    anchor.parentElement?.insertBefore(bar, anchor);

    // Total hours
    const total = games.reduce((s, g) => s + g.playtime, 0);
    SE.$('#se-library-out').textContent = SE.t('libTotalHours', Math.round(total / 60).toLocaleString());

    // Persist a snapshot so profile.js can show "last known library size" even
    // when you're not on the /games page.
    SE.safe('lib:snapshot', () => saveSnapshot({ gameCount: games.length, totalMinutes: total }));
  }

  // Steam's current games page is a React app with its own sort, filter and
  // playtime, and its markup is generated class names we can't rearrange
  // safely. So there we add only what it lacks — the game count and the value
  // estimate — in a small floating bar outside its tree (never inside it).
  // Every game row links to its store page, which gives the app ids.
  function reactGameIds() {
    return SE.appIdsFromHrefs(SE.$$('a[href*="store.steampowered.com/app/"]').map((a) => a.href));
  }
  // The list fills in over a few seconds: wait until the count holds still.
  function insertReactBarWhenLoaded(last = -1, tries = 0) {
    if (SE.$('#se-library-toolbar')) return;
    const n = reactGameIds().length;
    if ((n !== last || n === 0) && tries < 20) {
      setTimeout(() => insertReactBarWhenLoaded(n, tries + 1), 1000);
      return;
    }
    if (n) insertReactBar();
  }
  // With your own Steam Web API key the whole library is known, with playtime. Without it only the games on the page are.
  async function fromKey() {
    const key = SE.ctx?.settings.steamWebApiKey;
    if (!key) return null;
    let id = location.pathname.match(/^\/profiles\/(7656\d{13})/)?.[1] || null;
    const vanity = location.pathname.match(/^\/id\/([^/]+)/)?.[1];
    if (!id && vanity) id = (await SE.api.resolveVanityUrl(decodeURIComponent(vanity), key))?.data?.response?.steamid || null;
    if (!/^7656\d{13}$/.test(id || '')) return null;
    const r = await SE.api.library(id, key);
    return r?.ok ? r.data : null;
  }
  async function insertReactBar() {
    if (SE.ctx?.settings.showFloatingTools === false) return;
    const all = await fromKey();
    if (SE.$('#se-library-toolbar')) return;
    const ids = all ? all.appids : reactGameIds();
    const bar = SE.el('div', { id: 'se-library-toolbar', class: 'se-toolbar se-library-float', dir: 'auto', role: 'region', 'aria-label': SE.t('libraryWord') },
      SE.el('span', { class: 'se-label' }, `${SE.t('libraryWord')}: ${ids.length} ${SE.t('gamesWord')}`),
      all ? SE.el('span', { class: 'se-muted' }, SE.t('libPlayed', Math.round(all.minutes / 60).toLocaleString(), all.unplayed)) : null,
      SE.ctx?.settings.showLibraryValue
        ? SE.el('button', { class: 'se-btn', id: 'se-library-value', onclick: () => estimateLibraryValue(all ? ids : reactGameIds()) }, SE.t('estimateLibraryValue'))
        : null,
      all?.games && SE.ctx?.settings.showLibraryInsights !== false ? SE.el('button', { class: 'se-btn', id: 'se-library-insights-btn', 'aria-expanded': 'false', onclick: () => toggleInsights(all) }, SE.t('libInsights')) : null,
      SE.el('span', { id: 'se-library-out', class: 'se-muted', role: 'status', 'aria-live': 'polite' }, '')
    );
    document.body.appendChild(bar);
    SE.safe('lib:snapshot', () => saveSnapshot({ gameCount: ids.length, totalMinutes: all ? all.minutes : null }));
  }

  // Backlog, most played, what to play next and export, from your own key's answer. A panel of its own beside
  // Steam's list (never inside its React tree).
  let opening = false;
  async function toggleInsights(all) {
    const btn = SE.$('#se-library-insights-btn');
    const open = SE.$('#se-library-insights');
    if (open) { open.parentNode.removeChild(open); btn.setAttribute('aria-expanded', 'false'); btn.focus(); return; }
    if (opening) return; // a second click while the marks load
    opening = true;
    try { await buildInsights(all, btn); } finally { opening = false; }
  }
  async function buildInsights(all, btn) {
    const L = SE.libraryStats;
    const games = L.fromRows(all.games);
    let marks = (await chrome.storage.local.get(L.MARKS_KEY))[L.MARKS_KEY] || {};
    const hours = (m) => SE.t('libHours', (m / 60).toFixed(m < 600 ? 1 : 0));
    // The backlog board: pick a bucket, sort it, and mark a game finished or set aside (kept in this browser).
    const LABEL = { never: 'libNeverN', underHour: 'libUnderHourN', thisYear: 'libThisYearN', finished: 'libFinishedN', skip: 'libSkipN' };
    let current = 'never', order = 'name';
    const list = SE.el('ul', { class: 'se-lib-list' });
    const buckets = SE.el('div', { class: 'se-toolbar', role: 'group', 'aria-label': SE.t('libBacklog') });
    const sortSel = SE.el('select', { class: 'se-input', 'aria-label': SE.t('libSortLabel') },
      ...[['name', 'libSortName'], ['hours', 'libSortHours'], ['last', 'libSortLast']].map(([v, k]) => SE.el('option', { value: v }, SE.t(k))));
    sortSel.addEventListener('change', () => { order = sortSel.value; draw(); });
    // The bucket buttons stay in place (only their text and state change), so focus stays on the one pressed.
    const bucketBtn = Object.fromEntries(Object.keys(LABEL).map((k) => [k,
      SE.el('button', { class: 'se-btn se-btn-quiet', onclick: () => { current = k; draw(); } })]));
    buckets.append(...Object.values(bucketBtn));
    const draw = (focusRow = -1) => {
      const board = L.board(games, marks);
      for (const k of Object.keys(LABEL)) {
        bucketBtn[k].textContent = SE.t(LABEL[k], board[k].length);
        bucketBtn[k].setAttribute('aria-pressed', String(k === current));
      }
      const rows = L.sortBy(board[current], order);
      list.textContent = '';
      list.setAttribute('aria-label', SE.t(LABEL[current], rows.length));
      for (const [i, g] of rows.slice(0, 50).entries()) {
        const pick = SE.el('select', { class: 'se-input se-lib-mark', 'aria-label': SE.t('libMarkFor', g.name) },
          ...[['', 'libMarkNone'], ['finished', 'libMarkFinished'], ['skip', 'libMarkSkip']].map(([v, k]) => SE.el('option', { value: v }, SE.t(k))));
        pick.value = marks[g.appid] || '';
        pick.addEventListener('change', async () => {
          marks = L.mark(marks, g.appid, pick.value);
          await chrome.storage.local.set({ [L.MARKS_KEY]: marks });
          draw(i); // the game leaves this list: focus the row that took its place
        });
        list.append(SE.el('li', null, SE.el('a', { href: `https://store.steampowered.com/app/${g.appid}/`, target: '_blank', rel: 'noopener' }, g.name), ' ',
          SE.el('span', { class: 'se-muted' }, g.minutes ? hours(g.minutes) : SE.t('libNeverPlayed')), ' ', pick));
      }
      if (rows.length > 50) list.append(SE.el('li', { class: 'se-muted' }, SE.t('libAndMore', rows.length - 50)));
      if (!rows.length) list.append(SE.el('li', { class: 'se-muted' }, SE.t('libBucketEmpty')));
      if (focusRow >= 0) {
        const picks = list.querySelectorAll('select');
        (picks[Math.min(focusRow, picks.length - 1)] || bucketBtn[current]).focus();
      }
    };
    const top = L.top(games, 10);
    const max = top[0]?.minutes || 1;
    const panel = SE.el('section', { id: 'se-library-insights', class: 'se-panel se-library-insights', dir: SE.uiDir(), 'aria-label': SE.t('libInsights') },
      SE.el('div', { class: 'se-panel-h' }, SE.t('libInsights'),
        SE.el('button', { class: 'se-btn se-btn-quiet se-close', 'aria-label': SE.t('closeWord'), onclick: () => toggleInsights(all) }, '×')),
      SE.el('h3', null, SE.t('libBacklog')),
      buckets,
      SE.el('div', { class: 'se-toolbar' }, sortSel,
        SE.el('button', { class: 'se-btn', onclick: () => download('steam-library.csv', L.toCsv(games, marks)) }, SE.t('exportCsv'))),
      list,
      SE.el('h3', null, SE.t('libMostPlayed')),
      SE.el('ol', { class: 'se-lib-bars' }, ...top.map((g) => SE.el('li', null,
        SE.el('span', { class: 'se-lib-bar-name' }, g.name),
        SE.el('span', { class: 'se-lib-bar', 'aria-hidden': 'true' }, SE.el('span', { style: { width: `${Math.max(2, Math.round((g.minutes / max) * 100))}%` } })),
        SE.el('span', { class: 'se-lib-bar-val' }, hours(g.minutes))))),
      SE.el('h3', null, SE.t('libPlayNext')),
      SE.el('p', { class: 'se-muted' }, SE.t('libPlayNextHint')),
      SE.el('ul', { class: 'se-lib-list' }, ...L.playNext(games, 10).map((g) => SE.el('li', null,
        SE.el('a', { href: `https://store.steampowered.com/app/${g.appid}/`, target: '_blank', rel: 'noopener' }, g.name), ' ',
        SE.el('span', { class: 'se-muted' }, g.minutes ? hours(g.minutes) : SE.t('libNeverPlayed')))))
    );
    draw();
    document.body.appendChild(panel);
    btn.setAttribute('aria-expanded', 'true');
    panel.querySelector('.se-close').focus();
  }
  function download(name, content) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv' }));
    const a = SE.el('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const SNAPSHOT_KEY = 'se_library_snapshot_v1';
  async function saveSnapshot(patch) {
    const key = SE.profileKeyFromPath();
    if (!key) return;
    const all = await new Promise((r) => chrome.storage.local.get([SNAPSHOT_KEY], (d) => r(d[SNAPSHOT_KEY] || {})));
    all[key] = { ...(all[key] || {}), ...patch, ts: Date.now() };
    chrome.storage.local.set({ [SNAPSHOT_KEY]: all });
  }

  // Sums the CURRENT store price of each game, one at a time, and says how far it got. Not what you paid (Steam
  // doesn't show that), and nothing is extrapolated. The button stops and continues.
  let run = null; // { prices: Map<appid, number|null>, currency, on }
  async function estimateLibraryValue(appids) {
    const out = SE.$('#se-library-out'), btn = SE.$('#se-library-value');
    if (run?.on) { run.on = false; return; }
    const ids = Array.isArray(appids) ? appids : readGames().map((g) => g.appid);
    // Continue a run that was stopped; a finished one starts over with today's prices.
    if (!run || ids.every((id) => run.prices.has(id))) run = { prices: new Map(), currency: null };
    const me = run;
    me.on = true;
    btn.textContent = SE.t('stopWord');
    const country = SE.ctx?.country || 'us';
    let note = '';
    for (const id of ids) {
      if (!me.on) break;
      if (me.prices.has(id)) continue;
      const r = await SE.api.appDetails(id, country);
      if (r?.rateLimited) { note = SE.t('steamBusy', new Date(r.retryAt || Date.now() + 60_000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })); break; }
      if (!r?.ok) continue;
      const po = r.data?.[id]?.data?.price_overview;
      // One currency only: the store doesn't mix them, and a sum must not either.
      if (po?.currency) me.currency = me.currency || po.currency;
      me.prices.set(id, po && po.currency === me.currency && Number.isFinite(po.final) ? po.final / 100 : null);
      report();
    }
    me.on = false;
    const c = report();
    btn.textContent = SE.t(me.prices.size < ids.length ? 'continueWord' : 'estimateLibraryValue');
    if (note) out.append(' ', note);
    if (c.priced) SE.safe('lib:valueSnapshot', () => saveSnapshot({ known: { ...c, currency: me.currency } }));

    function report() {
      const got = ids.map((id) => me.prices.get(id)).filter((v) => v != null);
      const value = got.reduce((a, v) => a + v, 0);
      out.textContent = got.length ? SE.t('libValueKnown', SE.formatMoney(value, me.currency), got.length, ids.length)
        : me.prices.size ? SE.t('libValueFailed', country.toUpperCase()) : '';
      return { value, priced: got.length, total: ids.length };
    }
  }

  function readGames() {
    return SE.$$('.gameListRow, .game_list_row, [data-appid]').map((row) => {
      const appid = row.getAttribute('data-appid') || row.id?.replace(/^game_/, '') || '';
      const name = row.querySelector('.gameListRowItemName, .game_name')?.textContent?.trim() || '';
      const hoursMatch = row.textContent.match(/([\d.]+)\s*hrs?/i);
      const playtime = hoursMatch ? Math.round(parseFloat(hoursMatch[1]) * 60) : 0;
      return { node: row, appid, name, playtime };
    }).filter(g => g.appid);
  }

  function sort(key, dir) {
    const games = readGames();
    if (!games.length) return;
    games.sort((a, b) => {
      const va = key === 'name' ? a.name.toLowerCase() : a.playtime;
      const vb = key === 'name' ? b.name.toLowerCase() : b.playtime;
      if (va < vb) return dir === 'asc' ? -1 : 1;
      if (va > vb) return dir === 'asc' ? 1 : -1;
      return 0;
    });
    const parent = games[0].node.parentElement;
    games.forEach(g => parent.appendChild(g.node));
  }

  function filterUnplayed() {
    for (const g of readGames()) g.node.style.display = g.playtime > 0 ? 'none' : '';
  }
  function clearFilters() {
    for (const g of readGames()) g.node.style.display = '';
  }
})();
