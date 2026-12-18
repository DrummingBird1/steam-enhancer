// Steam Community Market prices and fees for the wallet that is signed in. Pure, unit-tested. Everything is in
// whole minor units (hundredths of the wallet currency).
//
// Steam gives each wallet a lowest allowed price, a price step and two fee rates (g_rgWalletInfo on its pages).
// Until 1.6.1 this extension assumed "one cent, one cent, 5 % + 10 %" for everyone. Now a wallet with any of those
// values missing or odd has no rules at all, and no amount is shown for it: there is no fallback.
(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  const wholeAtLeastOne = (v) => { const n = Number(v); return v != null && v !== '' && Number.isInteger(n) && n >= 1 ? n : null; };
  const rate = (v) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) && n >= 0 && n < 1 ? n : null; };

  function rules({ minimum, step, steamFee, publisherFee }) {
    // The nearest price Steam accepts: never under the lowest allowed price, always on a step.
    const toValidPrice = (minor) => {
      if (!Number.isFinite(minor)) return null;
      if (minor <= minimum) return minimum;
      if (minor <= step) return step;
      return Math.floor(minor / step + 0.5) * step;
    };
    const fee = (receive, pct) => (pct > 0 ? toValidPrice(Math.floor(receive * pct)) : 0);
    const buyerPays = (receive) => {
      if (!Number.isInteger(receive) || receive < 1) return null;
      return toValidPrice(receive) + fee(receive, steamFee) + fee(receive, publisherFee);
    };
    // The most the seller can receive while the buyer pays no more than `buyer`. null when the price is too low to
    // cover the fees.
    const sellerReceives = (buyer) => {
      if (!Number.isInteger(buyer) || buyer < 1) return null;
      let r = toValidPrice(Math.floor(buyer / (1 + steamFee + publisherFee)));
      while (r > 0 && buyerPays(r) > buyer) r = r <= minimum ? 0 : r > step ? toValidPrice(r - step) : minimum;
      if (r <= 0) return null;
      for (let up = toValidPrice(r + step); up > r && buyerPays(up) <= buyer; up = toValidPrice(r + step)) r = up;
      return r;
    };
    return { minimum, step, steamFee, publisherFee, toValidPrice, buyerPays, sellerReceives };
  }

  SE.walletRules = {
    // g_rgWalletInfo → rules, or null when a value the price depends on is missing.
    fromWalletInfo(info) {
      if (!info) return null;
      const r = {
        minimum: wholeAtLeastOne(info.wallet_market_minimum), step: wholeAtLeastOne(info.wallet_currency_increment),
        steamFee: rate(info.wallet_fee_percent), publisherFee: rate(info.wallet_publisher_fee_percent_default)
      };
      return Object.values(r).some((v) => v == null) ? null : rules(r);
    },
    // An item can carry its own publisher fee ("market_fee" in its description).
    withPublisherFee(r, marketFee) {
      const p = rate(marketFee);
      return r && p != null ? rules({ ...r, publisherFee: p }) : r;
    }
  };
})(globalThis);
