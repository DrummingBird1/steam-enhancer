// Price per hour of play. Pure helpers, no DOM, no chrome.* — covered by scripts/unit-test.js.
// The hours come from your own playtime when you own the game (your Steam Web API key), else from the median
// playtime of the reviewers in one page of Steam's own review answer. The source is always said next to it.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  SE.playtime = {
    KEY: 'se_hours_v1',
    CAP: 600,
    // Fewer reviewers than this say too little.
    MIN_REVIEWERS: 5,

    median(values) {
      const v = (values || []).map(Number).filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
      if (!v.length) return null;
      const m = Math.floor(v.length / 2);
      return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
    },

    // Steam's ajaxappreviews answer → { h, n }: the median of the reviewers' total playtime, in hours, and how many.
    // null when too few reviewers played at all. Reduced in the service worker, so only this is cached.
    fromReviews(data) {
      const mins = (data?.reviews || []).map((r) => Number(r?.author?.playtime_forever)).filter((x) => x > 0);
      if (mins.length < SE.playtime.MIN_REVIEWERS) return null;
      return { h: Math.round((SE.playtime.median(mins) / 60) * 10) / 10, n: mins.length };
    },

    // Price for one hour, in the price's own currency. null when either part is unknown or under half an hour.
    perHour(price, hours) {
      if (price == null || !Number.isFinite(price) || !Number.isFinite(hours) || hours < 0.5) return null;
      return Math.round((price / hours) * 100) / 100;
    },

    // Keep what a store page learned, so the wishlist can sort by it. Newest CAP games are kept.
    remember(store, appid, entry, now = Date.now(), cap = SE.playtime.CAP) {
      const all = { ...(store || {}) };
      if (entry && Number.isFinite(entry.h)) all[String(appid)] = { h: entry.h, src: entry.src, n: entry.n || 0, ts: now };
      const keep = Object.entries(all).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0)).slice(0, cap);
      return Object.fromEntries(keep);
    }
  };
})(globalThis);
