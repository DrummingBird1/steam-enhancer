// Steam Enhancer — a sample of a game's reviews (SE.reviewSample). Pure, no DOM, no network.
// The store page's own review section loads its reviews as JSON from ajaxappreviews; the service worker asks for
// one page of 100 (most helpful first, all languages) and reduces it here before caching, so only this compact
// form is stored. Price per hour, the review filter and "most helpful review" all read the same sample: since
// Steam renders the reviews with React, the extension no longer reads or hides review cards on the page.
(function (root) {
  const SE = (root.SteamEnhancer = root.SteamEnhancer || {});

  const TEXT = 120; // characters of each review kept for the filter's list (100 per game, cached: keep it small)

  // Words: space-separated runs, but each Chinese or Japanese character counts as one (those scripts use no spaces).
  const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
  function words(text) {
    const s = String(text || '');
    const cjk = (s.match(CJK) || []).length;
    return cjk + s.replace(CJK, ' ').trim().split(/\s+/).filter(Boolean).length;
  }

  // The page's language (<html lang>) → Steam's name for it in review data, or null.
  const STEAM_LANG = { en: 'english', de: 'german', ru: 'russian', 'pt-br': 'brazilian', pt: 'portuguese', fr: 'french', es: 'spanish',
    'es-419': 'latam', it: 'italian', pl: 'polish', uk: 'ukrainian', tr: 'turkish', nl: 'dutch', sv: 'swedish', cs: 'czech',
    'zh-cn': 'schinese', 'zh-tw': 'tchinese', ja: 'japanese', ko: 'koreana', th: 'thai', vi: 'vietnamese' };

  SE.reviewSample = {
    TEXT,

    // ajaxappreviews answer → { h, n, list }. h/n: SE.playtime.fromReviews (median hours of the reviewers who
    // played, and how many; h null when too few). list: one compact entry per review.
    reduce(data) {
      const reviews = Array.isArray(data?.reviews) ? data.reviews : [];
      const med = SE.playtime.fromReviews(data); // loaded before this file everywhere
      const list = reviews.filter((r) => r && r.recommendationid).map((r) => {
        const text = String(r.review || '').replace(/\s+/g, ' ').trim();
        return {
        id: String(r.recommendationid),
        up: r.voted_up === true ? true : r.voted_up === false ? false : null,
        h: Math.round((Number(r.author?.playtime_forever) || 0) / 6) / 10,
        w: words(text),
        v: Number(r.votes_up) || 0,
        t: text.slice(0, TEXT),
        cut: text.length > TEXT,
        s: /^\d{17}$/.test(String(r.author?.steamid || '')) ? String(r.author.steamid) : null,
        lang: typeof r.language === 'string' ? r.language.slice(0, 16) : null
        };
      });
      return { h: med ? med.h : null, n: med ? med.n : 0, list };
    },

    // Reviews that pass the filter: { minHours, minWords, rec: '' | 'yes' | 'no' }. A review whose recommendation
    // is unknown passes only when no recommendation is asked for.
    filter(list, f = {}) {
      return (list || []).filter((r) => {
        if (f.minHours > 0 && !(r.h >= f.minHours)) return false;
        if (f.minWords > 0 && !(r.w >= f.minWords)) return false;
        if (f.rec === 'yes' && r.up !== true) return false;
        if (f.rec === 'no' && r.up !== false) return false;
        return true;
      });
    },

    steamLang(htmlLang) {
      const l = String(htmlLang || '').toLowerCase();
      return STEAM_LANG[l] || STEAM_LANG[l.split('-')[0]] || null;
    },

    // Reviews in `lang` first, otherwise in the sample's order (most helpful first).
    order(list, lang) {
      return lang ? [...(list || [])].sort((a, b) => (b.lang === lang) - (a.lang === lang)) : [...(list || [])];
    },

    // The review most people found helpful, preferring one in `lang`; null when none has a helpful vote.
    best(list, lang) {
      let best = null, mine = null;
      for (const r of list || []) {
        if (!(r.v > 0 && r.t)) continue;
        if (!best || r.v > best.v) best = r;
        if (lang && r.lang === lang && (!mine || r.v > mine.v)) mine = r;
      }
      return mine || best;
    },

    // Link to the full review on the author's profile, or null without an author id.
    url(r, appid) {
      return r?.s && /^\d+$/.test(String(appid)) ? `https://steamcommunity.com/profiles/${r.s}/recommended/${appid}/` : null;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
