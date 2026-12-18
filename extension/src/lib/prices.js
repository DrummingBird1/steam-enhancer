(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  // What a bundle's games cost one by one, or null unless every one of them has a price in the page's currency: a sum
  // with a game missing would call a good bundle a bad one.
  SE.prices = {
    sumSeparately(prices, expected, currency) {
      if (!currency || prices.length !== expected || prices.some((p) => !p || !Number.isFinite(p.price) || p.currency !== currency)) return null;
      return prices.reduce((a, p) => a + p.price, 0);
    }
  };

  // Resolve a Steam appid → an ITAD price summary (current low + Steam's own
  // historical low). Returns null on any failure, or the string 'needsItadKey'
  // specifically when no IsThereAnyDeal API key is configured (Options → Region),
  // or 'unavailable' when ITAD didn't answer
  // — callers use that to show a helpful "add a free key" message instead of
  // just going quiet. Response parsing lives in itad.js (unit-tested).
  SE.priceSummary = async (appid, country = 'us') => {
    if (!appid) return null;
    try {
      const lookup = await SE.api.itadLookup(appid);
      if (lookup?.needsItadKey) return 'needsItadKey';
      // Not answering (down, rate-limited, offline) is not the same as "no
      // data for this game": say so instead of an empty row.
      if (!lookup?.ok) return 'unavailable';
      const game = SE.itad.gameFromLookup(lookup.data);
      if (!game) return null;
      const [prices, low] = await Promise.all([
        SE.api.itadPrices(game.id, country),
        SE.api.itadHistoryLow(game.id, country)
      ]);
      if (!prices?.ok && !low?.ok) return 'unavailable';
      return {
        itadId: game.id,
        slug: game.slug,
        currentLow: SE.itad.bestDeal(prices?.data, game.id),
        historicalLow: SE.itad.storeLow(low?.data, game.id)
      };
    } catch (e) {
      SE.warn('priceSummary failed', e);
      return null;
    }
  };

  // IsThereAnyDeal asks for a visible link wherever its data is shown.
  SE.itadCredit = (slug) => SE.el('a', { href: slug ? `${SE.itad.SITE}game/${encodeURIComponent(slug)}/info/` : SE.itad.SITE, target: '_blank', rel: 'noopener', class: 'se-link' }, SE.t('itadCredit'));

  // Batched variant for list pages (search/wishlist): resolves many appids'
  // ITAD ids in parallel (each cached 24h individually, so repeat visits are
  // cheap), then makes ONE prices call and ONE storelow call covering all of
  // them, instead of 2N separate calls. Returns a Map<appid, summary> (missing
  // keys mean "couldn't resolve"), or the string 'needsItadKey'.
  SE.priceSummaryBatch = async (appids, country = 'us') => {
    const uniqueIds = [...new Set(appids)].filter(Boolean);
    if (!uniqueIds.length) return new Map();

    const lookups = await Promise.all(uniqueIds.map(async (appid) => {
      const r = await SE.api.itadLookup(appid);
      if (r?.needsItadKey) return { appid, needsItadKey: true };
      const game = r?.ok ? SE.itad.gameFromLookup(r.data) : null;
      return { appid, itadId: game?.id || null, slug: game?.slug || null };
    }));
    if (lookups.some((l) => l.needsItadKey)) return 'needsItadKey';

    const resolved = lookups.filter((l) => l.itadId);
    if (!resolved.length) return new Map();

    // ITAD's batch endpoints take at most 200 ids per call.
    const out = new Map();
    for (let i = 0; i < resolved.length; i += 200) {
      const chunk = resolved.slice(i, i + 200);
      const ids = chunk.map((l) => l.itadId);
      const [pricesResp, lowResp] = await Promise.all([
        SE.api.itadPricesBatch(ids, country),
        SE.api.itadHistoryLowBatch(ids, country)
      ]);
      if (pricesResp?.needsItadKey || lowResp?.needsItadKey) return 'needsItadKey';
      for (const { appid, itadId, slug } of chunk) {
        out.set(appid, {
          itadId, slug,
          currentLow: SE.itad.bestDeal(pricesResp?.data, itadId),
          historicalLow: SE.itad.storeLow(lowResp?.data, itadId)
        });
      }
    }
    return out;
  };

})(window);
