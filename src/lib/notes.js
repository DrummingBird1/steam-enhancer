// Per-app user notes + extension-local blocklist. Loaded into every content script.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  const NOTES_KEY = 'se_notes_v1';
  const BLOCK_KEY = 'se_blocklist_v1';
  const PRICEHIST_KEY = 'se_price_history_v1';

  SE.notes = {
    async get(appid) {
      return new Promise((r) => chrome.storage.local.get([NOTES_KEY], (d) => {
        r((d[NOTES_KEY] || {})[appid] || '');
      }));
    },
    async set(appid, text) {
      return new Promise((r) => chrome.storage.local.get([NOTES_KEY], (d) => {
        const all = d[NOTES_KEY] || {};
        if (text) all[appid] = text; else delete all[appid];
        chrome.storage.local.set({ [NOTES_KEY]: all }, () => r(all));
      }));
    },
    async all() {
      return new Promise((r) => chrome.storage.local.get([NOTES_KEY], (d) => r(d[NOTES_KEY] || {})));
    }
  };

  SE.blocklist = {
    async get() {
      return new Promise((r) => chrome.storage.local.get([BLOCK_KEY], (d) => {
        r(new Set(d[BLOCK_KEY] || []));
      }));
    },
    async add(appid) {
      const cur = await SE.blocklist.get();
      cur.add(String(appid));
      return new Promise((r) => chrome.storage.local.set({ [BLOCK_KEY]: [...cur] }, () => r(cur)));
    },
    async remove(appid) {
      const cur = await SE.blocklist.get();
      cur.delete(String(appid));
      return new Promise((r) => chrome.storage.local.set({ [BLOCK_KEY]: [...cur] }, () => r(cur)));
    },
    async clear() {
      return new Promise((r) => chrome.storage.local.set({ [BLOCK_KEY]: [] }, r));
    }
  };

  // Per-app Steam price seen on each store-page visit: the last one (for the
  // "price drop since last visit" tag) plus a series of changes (the chart's
  // fallback when there's no ITAD key). Stored as
  // { price, currency, ts, series: [[ts, price], …] }. Prices in different
  // currencies (another store country, travel) aren't comparable, so a
  // currency change starts the series over. Entries from before 1.5.0 have no
  // currency and are taken to be in the current one.
  const SERIES_MAX = 120;
  const sameCurrency = (entry, currency) => !entry?.currency || !currency || entry.currency === currency;
  SE.priceHistory = {
    // Returns the previous entry, or null if there's none in this currency.
    async record(appid, price, currency) {
      if (!appid || price == null) return null;
      let prev = null;
      // A failed save (a full store) still answers with what was there, as before.
      await SE.updateLocal(PRICEHIST_KEY, (stored) => {
        const all = stored || {};
        prev = sameCurrency(all[appid], currency) ? all[appid] : null;
        const now = Date.now();
        const series = prev?.series ? [...prev.series] : (prev ? [[prev.ts, prev.price]] : []);
        // Only changes are interesting; a step chart holds the price in between.
        if (!series.length || series[series.length - 1][1] !== price) series.push([now, price]);
        all[appid] = { price, currency: currency || prev?.currency || null, ts: now, series: series.slice(-SERIES_MAX) };
        return all;
      }).catch((e) => console.warn('[SteamEnhancer] price history not saved', e));
      return prev || null;
    },
    async get(appid, currency) {
      return new Promise((r) => chrome.storage.local.get([PRICEHIST_KEY], (d) => {
        const entry = (d[PRICEHIST_KEY] || {})[appid] || null;
        r(sameCurrency(entry, currency) ? entry : null);
      }));
    }
  };

  // Private per-item notes from the inventory: { "<appid>:<market_hash_name>": text }.
  // Kept in this browser (and in the Options backup); capped so it can't grow
  // without bound — the least recently written notes go first.
  const ITEM_NOTES_KEY = 'se_item_notes';
  const ITEM_NOTES_MAX = 500;
  SE.itemNotes = {
    async get(key) {
      return new Promise((r) => chrome.storage.local.get([ITEM_NOTES_KEY], (d) => r((d[ITEM_NOTES_KEY] || {})[key] || '')));
    },
    async set(key, text) {
      return new Promise((r) => chrome.storage.local.get([ITEM_NOTES_KEY], (d) => {
        const all = d[ITEM_NOTES_KEY] || {};
        delete all[key]; // re-inserted last, so it counts as the newest
        const t = String(text || '').trim().slice(0, 300);
        if (t) all[key] = t;
        const keys = Object.keys(all);
        if (keys.length > ITEM_NOTES_MAX) keys.slice(0, keys.length - ITEM_NOTES_MAX).forEach((k) => delete all[k]);
        chrome.storage.local.set({ [ITEM_NOTES_KEY]: all }, r);
      }));
    }
  };

  // Currency conversion via open.er-api.com (no key required). Falls back to no-op.
  SE.fx = {
    async rates(base = 'USD') {
      const key = `fx:${base}`;
      const cached = await new Promise((r) => chrome.storage.local.get([key], (d) => r(d[key] || null)));
      if (cached && Date.now() - cached.ts < 24 * 3600_000) return cached.rates;
      const resp = await SE.bg({
        type: 'fetchJson',
        url: `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`,
        cacheKey: `fx:${base}:raw`, ttl: 60 * 12
      });
      const rates = resp?.data?.rates;
      if (!rates) return null;
      chrome.storage.local.set({ [key]: { ts: Date.now(), rates } });
      return rates;
    },
    async convert(amount, from, to) {
      if (!amount || !from || !to || from === to) return amount;
      const rates = await SE.fx.rates(from);
      const r = rates?.[to];
      return r ? amount * r : null;
    },

    // Convert an amount into the user's configured "display currency" setting
    // (Options → Region). Returns null if the setting is unset, matches the
    // source currency, or the conversion fails — callers should skip rendering
    // the extra line in that case rather than show a broken value.
    async toDisplay(amount, fromCurrency) {
      if (!amount || !fromCurrency) return null;
      const settings = await SE.storage.getAll();
      const target = (settings.displayCurrency || '').trim().toUpperCase();
      if (!target || target === fromCurrency.toUpperCase()) return null;
      const v = await SE.fx.convert(amount, fromCurrency.toUpperCase(), target);
      return v != null ? { amount: v, currency: target } : null;
    }
  };

})(window);
