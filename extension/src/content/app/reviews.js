// Store app/sub/bundle pages — Review panels: breakdown, reload/live filters, most-helpful snippet,
// review-bomb heuristic.
// Registers into SE.storePage.panels; src/content/app.js decides which run.
(function () {
  'use strict';
  const SE = window.SteamEnhancer;
  const { panelBody } = SE.storePage;

  // Steam shows "Recent" and "All" review rows one under the other, as words. Side by side with the numbers,
  // and the difference, so a game that turned (up or down) stands out. Read from the page only.
  function addReviewCompare() {
    if (SE.$('#se-review-compare')) return;
    const rows = SE.$$('.user_reviews_summary_row');
    const all = rows.find((r) => r.getAttribute('itemprop') === 'aggregateRating') || null;
    // The recent row says "the last 30 days" in every language; a language row ("English reviews") does not.
    const recent = rows.find((r) => r !== all && /(^|\D)30(\D|$)/.test(String(r.getAttribute('data-tooltip-html') || '').replace(/\d{1,3}\s*%/, ''))) || null;
    const read = (r, count) => (r ? SE.parseReviewSummary(r.getAttribute('data-tooltip-html'), count) : null);
    const a = read(all, SE.$('meta[itemprop="reviewCount"]')?.getAttribute('content'));
    const b = read(recent);
    if (!a || !b) return;
    const word = (r) => r.querySelector('.game_review_summary')?.textContent.trim() || '';
    const diff = b.pct - a.pct;
    const cell = (s, r) => SE.el('td', null, SE.el('strong', null, `${s.pct}%`), ` · ${s.total.toLocaleString()}`,
      word(r) ? SE.el('div', { class: 'se-muted' }, word(r)) : null);
    panelBody()?.appendChild(SE.el('div', { class: 'se-row', id: 'se-review-compare' },
      SE.el('table', { class: 'se-mini-table' },
        SE.el('caption', { class: 'se-label' }, SE.t('reviewsCompare')),
        SE.el('tr', null, SE.el('th', { scope: 'col' }, SE.t('reviewsRecent')), SE.el('th', { scope: 'col' }, SE.t('reviewsAllTime'))),
        SE.el('tr', null, cell(b, recent), cell(a, all))),
      Math.abs(diff) >= 5 ? SE.tag(SE.t(diff > 0 ? 'reviewsRecentBetter' : 'reviewsRecentWorse', Math.abs(diff)), diff > 0 ? 'good' : 'bad') : null
    ));
  }

  function addReviewBreakdown() {
    // The all-time summary row carries itemprop="aggregateRating"; its tooltip
    // is localized ("98% of the 174,783 user reviews…", "99 % der 8.757 …"),
    // so only the numbers are read. Until 1.4.x this matched an English
    // pattern with a <br> the tooltip no longer has, and never showed.
    const row = SE.$('.user_reviews_summary_row[itemprop="aggregateRating"]') || SE.$('.user_reviews_summary_row');
    const summary = SE.parseReviewSummary(
      row?.getAttribute('data-tooltip-html'),
      SE.$('meta[itemprop="reviewCount"]')?.getAttribute('content')
    );
    if (!summary) return;
    const { pct, total } = summary;
    const positive = Math.round(total * pct / 100);
    panelBody()?.appendChild(SE.el('div', { class: 'se-row' },
      SE.el('span', { class: 'se-label' }, SE.t('reviews')),
      `${positive.toLocaleString()} ${SE.t('positiveWord')} · ${(total - positive).toLocaleString()} ${SE.t('negativeWord')} (${pct}%)`
    ));
  }

  // One sample per page view, shared by the filter and "most helpful review" (and cached by the service worker).
  let samplePromise = null;
  function reviewSample(appid) {
    if (!samplePromise) {
      samplePromise = SE.api.reviewSample(appid).then((r) => (r?.ok && Array.isArray(r.data?.list) ? r.data : null), () => null);
      samplePromise.then((d) => { if (!d) samplePromise = null; }); // a failed try is not kept for the whole page view
    }
    return samplePromise;
  }
  function pageLang() {
    return SE.reviewSample.steamLang(document.documentElement.lang);
  }

  function reviewItem(r, appid) {
    const url = SE.reviewSample.url(r, appid);
    return SE.el('li', { class: 'se-review-item' },
      SE.el('div', { class: 'se-muted' },
        r.up === true ? SE.t('reviewUp') : r.up === false ? SE.t('reviewDown') : '', r.up == null ? '' : ' · ',
        SE.t('reviewMeta', r.h, r.w, r.v)),
      SE.el('div', { class: 'se-quote' }, r.t + (r.cut ? '…' : '')),
      url ? SE.el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, SE.t('reviewReadFull')) : null);
  }

  // Review filter. Steam renders the review section with React, so nothing there is read, hidden or changed: the
  // filter works on a sample of 100 reviews (the JSON that section loads itself) and lists the matches beside it.
  function addReviewFilters(appid) {
    const reviewSection = SE.$('#app_reviews_hash') || SE.$('#Reviews_summary');
    if (!reviewSection || SE.$('#se-review-filters')) return;

    // Reload-based filters: these hand off to Steam's own server-side filtering after a page load.
    const reloadBar = SE.el('div', { class: 'se-toolbar' },
      SE.el('span', { class: 'se-label' }, SE.t('reloadWithFilter')),
      SE.el('a', { class: 'se-btn', href: location.pathname + '?filter=summary&filterLanguage=all' }, SE.t('allLanguages')),
      SE.el('a', { class: 'se-btn', href: location.pathname + '?filter=recent' }, SE.t('recentOnly')),
      SE.el('a', { class: 'se-btn', href: location.pathname + '?filter=summary&review_type=positive' }, SE.t('positiveOnly')),
      SE.el('a', { class: 'se-btn', href: location.pathname + '?filter=summary&review_type=negative' }, SE.t('negativeOnly'))
    );

    const minHours = SE.el('input', { type: 'number', min: '0', step: '1', placeholder: SE.t('minHrsPlaceholder'), 'aria-label': SE.t('minHrsPlaceholder'), class: 'se-input', style: { width: '70px' } });
    const minWords = SE.el('input', { type: 'number', min: '0', step: '5', placeholder: SE.t('minWordsPlaceholder'), 'aria-label': SE.t('minWordsPlaceholder'), class: 'se-input', style: { width: '80px' } });
    const recFilter = SE.el('select', { class: 'se-input', 'aria-label': SE.t('reviewRecLabel') },
      SE.el('option', { value: '' }, SE.t('anyRecommendation')),
      SE.el('option', { value: 'yes' }, SE.t('recommendedOnly')),
      SE.el('option', { value: 'no' }, SE.t('notRecommendedOnly'))
    );
    // Only the count line is announced; the list itself is not a live region.
    const count = SE.el('div', { class: 'se-muted', role: 'status', 'aria-live': 'polite' });
    const list = SE.el('div');
    const out = SE.el('div', { class: 'se-review-results' }, count, list);
    const bar = SE.el('div', { class: 'se-toolbar' },
      SE.el('span', { class: 'se-label' }, SE.t('reviewSampleLabel')),
      minHours, minWords, recFilter,
      SE.el('button', { class: 'se-btn', type: 'button', onclick: () => SE.safe('reviewFilterApply', apply) }, SE.t('applyWord')),
      SE.el('button', { class: 'se-btn', type: 'button', onclick: reset }, SE.t('resetWord'))
    );
    const box = SE.el('div', { id: 'se-review-filters', class: 'se-review-filters' }, reloadBar, bar, out);
    reviewSection.parentElement?.insertBefore(box, reviewSection);

    async function apply() {
      const f = { minHours: parseFloat(minHours.value) || 0, minWords: parseFloat(minWords.value) || 0, rec: recFilter.value };
      const sample = await reviewSample(appid);
      list.replaceChildren();
      if (!sample) { count.textContent = SE.t('reviewSampleUnavailable'); return; }
      const hits = SE.reviewSample.order(SE.reviewSample.filter(sample.list, f), pageLang());
      count.textContent = hits.length ? SE.t('reviewSampleCount', hits.length, sample.list.length) : SE.t('reviewSampleNone');
      if (hits.length) list.append(SE.el('ul', { class: 'se-review-list' }, ...hits.slice(0, 10).map((r) => reviewItem(r, appid))));
    }
    function reset() {
      minHours.value = ''; minWords.value = ''; recFilter.value = '';
      count.textContent = ''; list.replaceChildren();
    }
  }

  // The single most helpful review in the sample, quoted in the panel with a link to the whole review.
  async function addBestReview(appid) {
    const sample = await reviewSample(appid);
    const best = sample ? SE.reviewSample.best(sample.list, pageLang()) : null;
    if (!best) return;
    const url = SE.reviewSample.url(best, appid);
    panelBody()?.appendChild(SE.el('div', { class: 'se-row', id: 'se-best-review' },
      SE.el('span', { class: 'se-label' }, `${SE.t('mostHelpfulReview')} (${best.v.toLocaleString()} ${SE.t('foundHelpfulWord')}): `),
      SE.el('div', { class: 'se-quote' }, best.t + (best.cut ? '…' : '')),
      url ? SE.el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, SE.t('reviewReadFull')) : null
    ));
  }

  // Heuristic review-bomb flag: compares the last 3 days' negative ratio
  // (from Steam's own review-graph histogram endpoint) against the longer-run
  // monthly baseline. Flags only when both windows have enough volume to be
  // meaningful and the swing is large, to avoid crying wolf on quiet games.
  async function addReviewBombDetector(appid) {
    const r = await SE.api.reviewHistogram(appid);
    const rollups = r?.data?.results?.rollups;
    const recent = r?.data?.results?.recent;
    if (!Array.isArray(rollups) || !rollups.length || !Array.isArray(recent) || !recent.length) return;

    const stats = (arr) => {
      let up = 0, down = 0;
      for (const p of arr) { up += p.recommendations_up || 0; down += p.recommendations_down || 0; }
      const total = up + down;
      return { total, negRatio: total > 0 ? down / total : 0 };
    };
    const recentStats = stats(recent.slice(-3));
    const baselineStats = stats(rollups.slice(0, -1)); // exclude current partial month
    if (recentStats.total < 20 || baselineStats.total < 50) return;

    const spike = recentStats.negRatio - baselineStats.negRatio;
    if (spike >= 0.25) {
      panelBody()?.appendChild(SE.el('div', { class: 'se-row' },
        SE.tag(SE.t('possibleReviewBomb'), 'ignored'),
        ` ${SE.t('last3Days')} ${Math.round(recentStats.negRatio * 100)}% ${SE.t('negativeVs')} ${Math.round(baselineStats.negRatio * 100)}% ${SE.t('baselineWord')}`
      ));
    }
  }

  Object.assign(SE.storePage.panels, { addReviewCompare, addReviewBreakdown, addReviewFilters, addBestReview, addReviewBombDetector });
})();
