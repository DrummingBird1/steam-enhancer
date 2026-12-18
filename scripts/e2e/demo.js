// Invented games and prices for the fake Steam (server.js): the store page, wishlist and library tests, and the store
// screenshots. None of these games exist; the numbers are made up.
const GAMES = [
  { id: 900010, name: 'Lantern Keep', usd: 19.99, cut: 40, low: 9.99, pct: 94, deck: 3 },
  { id: 900020, name: 'Orbit Gardeners', usd: 14.99, cut: 50, low: 7.49, pct: 97, deck: 3 },
  { id: 900030, name: 'Rustline Courier', usd: 29.99, cut: 0, low: 17.99, pct: 88, deck: 2 },
  { id: 900040, name: 'The Paper Harbor', usd: 24.99, cut: 25, low: 14.99, pct: 91, deck: 3 },
  { id: 900050, name: 'Glass Meridian', usd: 39.99, cut: 60, low: 15.99, pct: 85, deck: 2 },
  { id: 900060, name: 'Northbound Freight', usd: 9.99, cut: 0, low: 4.99, pct: 79, deck: 1 },
  { id: 900070, name: 'Moth & Marrow', usd: 17.99, cut: 33, low: 11.99, pct: 93, deck: 3 }
];
const CURRENCY = { us: 'USD', il: 'ILS', de: 'EUR', br: 'BRL', gb: 'GBP', pl: 'PLN', tr: 'USD', ar: 'USD', in: 'INR', ua: 'UAH', kz: 'KZT', jp: 'JPY', au: 'AUD' };
const RATE = { USD: 1, ILS: 3.6, EUR: 0.92, BRL: 5.4, GBP: 0.78, PLN: 4, INR: 84, UAH: 41, KZT: 480, JPY: 150, AUD: 1.5 };
const REGION = { us: 1, il: 1.02, de: 1.07, br: 0.6, gb: 1.05, pl: 1.04, tr: 0.55, ar: 0.55, in: 0.42, ua: 0.45, kz: 0.48, jp: 0.85, au: 1.01 };

const cur = (cc) => CURRENCY[String(cc || 'us').toLowerCase()] || 'USD';
const local = (usd, cc) => Math.max(0.5, Math.round(usd * (REGION[String(cc || 'us').toLowerCase()] || 1) * RATE[cur(cc)]) - 0.01);
const cents = (v) => Math.round(v * 100);
const text = (v, c) => new Intl.NumberFormat('en', { style: 'currency', currency: c }).format(v);
const game = (id) => GAMES.find((g) => String(g.id) === String(id)) || { id, name: `Demo Game ${id}`, usd: 19.99, cut: 0, low: 9.99, pct: 90, deck: 3 };
const priceOf = (g, cc) => {
  const full = local(g.usd, cc), now = g.cut ? Math.round(full * (100 - g.cut)) / 100 : full;
  return { full, now, currency: cur(cc), cut: g.cut };
};
const money = (amount, currency) => ({ amount, amountInt: cents(amount), currency });

// A price log like IsThereAnyDeal's: it holds changes only, newest first.
function history(g, cc, now = Date.now(), shape) {
  const p = priceOf(g, cc), low = local(g.low, cc), day = 86400000;
  // A given shape: [days ago, place between the historical low (0) and full price (1)] (store pictures).
  if (shape) return shape.map(([ago, f]) => {
    const amount = Math.round((low + (p.full - low) * f) * 100) / 100;
    return { timestamp: new Date(now - ago * day).toISOString(), shop: { id: 61, name: 'Steam' }, deal: { price: money(amount, p.currency), regular: money(p.full, p.currency), cut: Math.round((1 - amount / p.full) * 100) } };
  }).reverse();
  const steps = [[1080, 0], [940, 20], [926, 0], [760, 33], [746, 0], [560, 40], [546, 0], [400, 'low'], [386, 0], [210, 25], [196, 0], [6, g.cut]];
  return steps.map(([ago, cut]) => {
    const amount = cut === 'low' ? low : Math.round(p.full * (100 - cut)) / 100;
    return { timestamp: new Date(now - ago * day).toISOString(), shop: { id: 61, name: 'Steam' }, deal: { price: money(amount, p.currency), regular: money(p.full, p.currency), cut: cut === 'low' ? 50 : cut } };
  }).reverse();
}

// Answers for everything that is not steamcommunity.com. Returns undefined when this is not one of them.
function answer({ host, path: p, query: q, body }, state) {
  // One page of reviews: seven reviewers with playtime (median 20 h) and one who never played.
  if (host === 'store.steampowered.com' && p.startsWith('/ajaxappreviews/')) {
    const words = ['Great', 'cozy farming loop with a lot to do every season', 'Short but sweet', 'Too grindy for me after the first year, the late game drags on', 'Lovely', 'A relaxing game I keep coming back to on weekends', 'Not for me', 'Bought it twice'];
    return { success: 1, reviews: [300, 600, 900, 1200, 1500, 1800, 2400, 0].map((m, i) => ({
      recommendationid: String(1000 + i), language: 'english', review: words[i], voted_up: i !== 3 && i !== 6, votes_up: [5, 40, 0, 12, 1, 3, 0, 0][i],
      author: { steamid: String(76561198000000000n + BigInt(i)), playtime_forever: m } })) };
  }
  if (host === 'store.steampowered.com' && p === '/api/appdetails/') {
    const id = q.get('appids'), v = priceOf(game(id), q.get('cc'));
    return { [id]: { success: true, data: { price_overview: { currency: v.currency, initial: cents(v.full), final: cents(v.now), discount_percent: v.cut, final_formatted: text(v.now, v.currency) } } } };
  }
  if (host === 'api.isthereanydeal.com') {
    if (!q.get('key')) return { __status: 403, reason: 'Missing api key' };
    const cc = q.get('country');
    if (p === '/games/lookup/v1') { const g = game(q.get('appid')); return { found: true, game: { id: `demo-${g.id}`, slug: 'demo', title: g.name } }; }
    if (p === '/games/history/v2') return history(game(q.get('id').slice(5)), cc, Date.now(), state.priceShape);
    const ids = JSON.parse(body || '[]').map((i) => [i, game(i.slice(5))]);
    if (p === '/games/prices/v3') return ids.map(([id, g]) => { const v = priceOf(g, cc); return { id, deals: [{ shop: { id: 61, name: 'Steam' }, price: money(v.now, v.currency), regular: money(v.full, v.currency), cut: v.cut, url: 'https://isthereanydeal.com/' }] }; });
    if (p === '/games/storelow/v2') return ids.map(([id, g]) => ({ id, lows: [{ shop: { id: 61, name: 'Steam' }, price: money(Math.min(local(g.low, cc), priceOf(g, cc).now), cur(cc)), cut: 50, timestamp: new Date(Date.now() - 400 * 86400000).toISOString() }] }));
  }
  if (host === 'api.steampowered.com') {
    if (p.startsWith('/IWishlistService/GetWishlist')) return { response: { items: (state.wishlist || GAMES).map((g, i) => ({ appid: g.id, priority: i + 1, date_added: 1750000000 + i * 2500000 })) } };
    if (p.startsWith('/IStoreBrowseService/GetItems')) {
      const inp = JSON.parse(q.get('input_json')), cc = inp.context.country_code;
      return { response: { store_items: inp.ids.map(({ appid }) => {
        const g = game(appid), v = priceOf(g, cc);
        return { appid, success: 1, name: g.name, store_url_path: `app/${appid}`, best_purchase_option: { final_price_in_cents: String(cents(v.now)), original_price_in_cents: String(cents(v.full)), discount_pct: v.cut, formatted_final_price: text(v.now, v.currency) },
          reviews: { summary_filtered: { percent_positive: g.pct, review_count: 4210 } }, platforms: { steam_deck_compat_category: g.deck }, release: { steam_release_date: 1700000000 } };
      }) } };
    }
    if (p.startsWith('/ISteamUserStats/GetNumberOfCurrentPlayers')) return { response: { player_count: 3184, result: 1 } };
    if (p.startsWith('/ISteamUser/ResolveVanityURL')) return { response: { steamid: '76561190000000001', success: 1 } };
    if (p.startsWith('/IPlayerService/GetOwnedGames')) {
      const recent = Math.floor(Date.now() / 1000) - 86400;
      return { response: { game_count: 3, games: [{ appid: 900010, name: 'Lantern Keep', playtime_forever: 600, rtime_last_played: recent }, { appid: 900020, name: 'Orbit Gardeners', playtime_forever: 0, rtime_last_played: 0 }, { appid: 900030, name: 'Rustline Courier', playtime_forever: 60, rtime_last_played: 1600000000 }] } };
    }
  }
  if (host === 'www.protondb.com') return { tier: 'platinum', total: 318, confidence: 'strong' };
  if (host === 'open.er-api.com') {
    const base = p.split('/').pop();
    return { result: 'success', base_code: base, rates: Object.fromEntries(Object.entries(RATE).map(([k, v]) => [k, v / (RATE[base] || 1)])) };
  }
  return undefined;
}
module.exports = { GAMES, game, priceOf, text, answer };
