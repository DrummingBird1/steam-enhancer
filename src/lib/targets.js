// Price targets ("alert me at"): { amount, currency }. Pure, unit-tested; shared by pages and the service worker.
// Until 1.6.1 a target was a bare number, so "20" set while Steam showed euros could fire at 20 dollars.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  SE.targets = {
    KEY: 'se_wishlist_targets',

    // A stored value, old or new → { amount, currency } or null. Old ones have currency null.
    read(v) {
      const amount = Number(v && typeof v === 'object' ? v.amount : v);
      if (!Number.isFinite(amount) || amount <= 0) return null;
      const c = v && typeof v === 'object' ? v.currency : null;
      return { amount, currency: /^[A-Z]{3}$/.test(c || '') ? c : null };
    },

    make: (amount, currency) => SE.targets.read({ amount, currency }),

    // 'hit' | 'above' | 'otherCurrency' | 'unknown' for a price against a target. A target without a currency is
    // compared as 1.6.1 did, and the caller then writes the currency down.
    check(target, price, currency) {
      if (!target || !Number.isFinite(price) || !currency) return 'unknown';
      if (target.currency && target.currency !== currency) return 'otherCurrency';
      return price <= target.amount ? 'hit' : 'above';
    }
  };
})(globalThis);
