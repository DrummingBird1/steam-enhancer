#!/usr/bin/env node
// Standalone regression check — NOT loaded by the extension itself.
//
// This codebase leans on a lot of best-effort CSS selectors and undocumented
// Steam endpoints (documented per-feature in code comments and in
// CHANGELOG.md), because there's no way to unit-test against Steam's real
// markup without a browser. This script is the next best thing: it makes
// real, read-only requests to live Steam pages/endpoints and checks that the
// patterns each feature depends on are still present. It has zero
// dependencies (just Node's built-in fetch, Node 18+) and never touches your
// account — everything it hits is public.
//
// Run manually before a release, or whenever Steam does one of its periodic
// redesigns and things "just stop working":
//
//   node scripts/smoke-test.js
//
// A failing check means the corresponding feature likely needs updating —
// it does NOT mean this script itself is broken.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SteamEnhancer-SmokeTest/1.0';

const checks = [];
function check(name, fn) { checks.push({ name, fn, warnOnly: false }); }
// For checks that can only ever be fully validated with a logged-in Steam
// session (this script is intentionally anonymous/cookie-free) — a failure
// here is a signal to re-check manually while logged in, not a hard failure.
function checkAuthOnly(name, fn) { checks.push({ name, fn, warnOnly: true }); }

check('Store app page: purchase/DLC/tags markup (app.js selectors)', async () => {
  // Portal 2 (appid 620) — stable, always-available, always on sale sometimes.
  const html = await (await fetch('https://store.steampowered.com/app/620/Portal_2/?l=english', { headers: { 'User-Agent': UA } })).text();
  assertIncludes(html, 'game_area_purchase', 'no .game_area_purchase block (used by DRM/price-drop tracking)');
  assertIncludes(html, 'glance_tags', 'no .glance_tags block (used by addCommunityTags)');
  assertIncludes(html, 'apphub_AppName', 'no .apphub_AppName (used by HLTB/community links titles)');
});

check('Store app page: review summary + country (reviews.js, SE.pageCountry)', async () => {
  const html = await (await fetch('https://store.steampowered.com/app/620/Portal_2/?l=german', { headers: { 'User-Agent': UA } })).text();
  assertTruthy(/user_reviews_summary_row[^>]*data-tooltip-html="[^"]*\d\s*%/.test(html), 'review summary tooltip with a % missing (addReviewBreakdown)');
  assertTruthy(/itemprop="reviewCount" content="\d+"/.test(html), 'meta[itemprop=reviewCount] missing (addReviewBreakdown total)');
  assertTruthy(/id="application_config"[^>]*data-userinfo="[^"]*country_code/.test(html), '#application_config country_code missing (SE.pageCountry)');
});

check('Wishlist page: owner steamid + country in #valve-ssr-data (wishlist.js)', async () => {
  // A vanity URL, so the owner has to come from the server-rendered state.
  const html = await (await fetch('https://store.steampowered.com/wishlist/id/gabelogannewell/', { headers: { 'User-Agent': UA } })).text();
  const ssr = (html.match(/<script[^>]*id="valve-ssr-data"[^>]*>([\s\S]*?)<\/script>/) || [])[1] || '';
  assertTruthy(ssr.length > 0, 'no #valve-ssr-data script');
  assertTruthy(/\\?"steamid\\?"\s*:\s*\\?"7656119\d{10}\\?"\s*,\s*\\?"sort\\?"/.test(ssr), 'wishlist owner steamid not found (SE.wishlistModel.ownerSteamId)');
  assertTruthy(/\\?"country_code\\?"\s*:\s*\\?"[A-Z]{2}\\?"/.test(ssr), 'country_code not found (SE.pageCountry)');
  assertIncludes(html, 'id="StoreTemplate"', 'no #StoreTemplate (wishlist panel anchor)');
});

check('Steam Web API: GetWishlist + StoreBrowse GetItems shapes (wishlist.js)', async () => {
  const wl = await (await fetch('https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=76561197960287930')).json();
  assertTruthy(wl && typeof wl.response === 'object', 'GetWishlist: no response object');
  const input = { ids: [{ appid: 620 }], context: { language: 'english', country_code: 'US' }, data_request: { include_reviews: true, include_platforms: true } };
  const j = await (await fetch(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`)).json();
  const item = j?.response?.store_items?.[0];
  assertTruthy(item?.success === 1 && item.name, 'GetItems: store_items[0] missing name/success');
  assertTruthy(item.best_purchase_option?.final_price_in_cents != null, 'GetItems: best_purchase_option.final_price_in_cents missing');
  assertTruthy(typeof item.reviews?.summary_filtered?.percent_positive === 'number', 'GetItems: reviews.summary_filtered.percent_positive missing');
  assertTruthy('steam_deck_compat_category' in (item.platforms || {}), 'GetItems: platforms.steam_deck_compat_category missing');
});

check('Store search page: result row markup (search.js selectors)', async () => {
  const html = await (await fetch('https://store.steampowered.com/search/?term=portal', { headers: { 'User-Agent': UA } })).text();
  assertIncludes(html, 'search_result_row', 'no .search_result_row (used to decorate search results)');
});

check('Steam Web API: GetNumberOfCurrentPlayers', async () => {
  const j = await (await fetch('https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=620')).json();
  assertTruthy(typeof j?.response?.player_count === 'number', 'response.player_count missing/not a number');
});

check('Steam Web API: GetGameAchievements names + percentages (info.js)', async () => {
  const j = await (await fetch('https://api.steampowered.com/IPlayerService/GetGameAchievements/v1/?appid=620&language=english')).json();
  const a = j?.response?.achievements?.[0];
  assertTruthy(a && typeof a.localized_name === 'string' && a.localized_name, 'achievements[].localized_name missing');
  assertTruthy(Number.isFinite(Number(a.player_percent_unlocked)), 'achievements[].player_percent_unlocked missing');
});

check('Market Beta item page: order book by name (market.js, inventory.js instant sell)', async () => {
  // The Beta page's own call; answers anonymously with the session's (here the IP's) currency.
  const qp = encodeURIComponent(JSON.stringify([753, '753-Sack of Gems']));
  const j = await (await fetch(`https://steamcommunity.com/market/orderbook?q=Load&qp=${qp}`, { headers: { 'User-Agent': UA } })).json();
  const d = j?.data?.data;
  assertTruthy(j?.data?.success === true && d, 'data.success / data.data missing');
  assertTruthy(Number.isFinite(Number(d.eCurrency)), 'eCurrency missing');
  assertTruthy(d.amtMaxBuyOrder > 0 && d.amtMinSellOrder > 0, 'amtMaxBuyOrder / amtMinSellOrder missing for a busy item');
});

check('Market item page: classic markup or the Beta React root (market.js)', async () => {
  const r = await fetch('https://steamcommunity.com/market/listings/753/' + encodeURIComponent('753-Sack of Gems'), { headers: { 'User-Agent': UA } });
  const html = await r.text();
  // Rate-limited (429) answers still carry a page; judge only a real item page.
  assertTruthy(/largeiteminfo|data-react-nav-root/.test(html), `neither classic markup nor the Beta root in the page (HTTP ${r.status})`);
});

check('Storefront API: appdetails price_overview shape', async () => {
  const j = await (await fetch('https://store.steampowered.com/api/appdetails/?appids=620&cc=us&filters=price_overview,basic')).json();
  assertTruthy(j?.['620']?.success === true, 'appdetails success flag missing');
});

check('Storefront API: featuredcategories (free-promo tracker)', async () => {
  const j = await (await fetch('https://store.steampowered.com/api/featuredcategories?cc=us&l=english')).json();
  assertTruthy(Array.isArray(j?.specials?.items), 'specials.items is not an array');
  if (j.specials.items.length) assertTruthy('discount_percent' in j.specials.items[0], 'item missing discount_percent');
});

check('Storefront API: appreviewhistogram (review-bomb detector)', async () => {
  const j = await (await fetch('https://store.steampowered.com/appreviewhistogram/620?l=english&review_score_preference=0')).json();
  assertTruthy(Array.isArray(j?.results?.rollups), 'results.rollups is not an array');
  assertTruthy(Array.isArray(j?.results?.recent), 'results.recent is not an array');
});

check('Storefront API: ajaxappreviews sample (price per hour, review filter, most helpful review)', async () => {
  const j = await (await fetch('https://store.steampowered.com/ajaxappreviews/620?filter=all&cursor=*&language=all&purchase_type=all&review_type=all&num_per_page=100')).json();
  assertTruthy(j?.success === 1 && Array.isArray(j.reviews), 'no reviews array');
  assertTruthy(j.reviews.some((r) => Number(r?.author?.playtime_forever) > 0), 'no author.playtime_forever');
  // The review filter and "most helpful review" read these from the same sample (SE.reviewSample).
  assertTruthy(j.reviews.length > 20, 'fewer than 20 reviews in one page');
  assertTruthy(j.reviews.every((r) => r.recommendationid && typeof r.review === 'string' && typeof r.voted_up === 'boolean'), 'review, voted_up or recommendationid missing');
  assertTruthy(j.reviews.some((r) => Number(r.votes_up) > 0) && j.reviews.every((r) => /^\d{17}$/.test(String(r.author?.steamid))), 'votes_up or author.steamid missing');
});

check('IsThereAnyDeal API: key requirement (v1.4.0 finding)', async () => {
  // Discovered in v1.4.0: every ITAD v2 endpoint this codebase calls now
  // requires a free, per-application API key (see service-worker.js's
  // withItadKey). This check confirms that's still true and the error shape
  // hasn't changed, since our needsItadKey detection depends on it.
  const r = await fetch('https://api.isthereanydeal.com/games/lookup/v1?appid=620');
  assertTruthy(r.status === 403, `expected 403 without a key, got ${r.status} — if ITAD made this key-free again, storage.js/service-worker.js's itadApiKey requirement could be relaxed`);
  const j = await r.json();
  assertTruthy(/api key/i.test(j?.reason_phrase || ''), 'error shape changed — check withItadKey()\'s detection still matches');
});

check('Community market: priceoverview endpoint', async () => {
  // Mann Co. Supply Crate Key — near-always listed, good canary item.
  const url = 'https://steamcommunity.com/market/priceoverview/?appid=440&country=US&currency=1&market_hash_name=' + encodeURIComponent('Mann Co. Supply Crate Key');
  const j = await (await fetch(url)).json();
  assertTruthy(j?.success === true, 'priceoverview success flag missing');
  assertTruthy(typeof j.lowest_price === 'string', 'lowest_price missing');
});

checkAuthOnly('Community market: listing page order-book script (market.js buy-order helper)', async () => {
  // NOTE: verified (2026) that Steam does not render Market_LoadOrderSpread(...)
  // for logged-out requests at all (no account_pulldown/login markers either —
  // it looks like a different anonymous template, not a broken selector). This
  // check can only give a real answer with a logged-in session, which this
  // anonymous script intentionally doesn't have. Re-run this specific check
  // manually (DevTools console, logged in, on any market listing page) with:
  //   [...document.scripts].some(s => s.textContent.includes('Market_LoadOrderSpread'))
  const url = 'https://steamcommunity.com/market/listings/440/' + encodeURIComponent('Mann Co. Supply Crate Key');
  const html = await (await fetch(url, { headers: { 'User-Agent': UA } })).text();
  assertIncludes(html, 'Market_LoadOrderSpread(', 'not present in the anonymous page (expected — needs a logged-in check, see note above)');
});

checkAuthOnly('Community market: pricehistory endpoint (market.js price-history chart)', async () => {
  // Verified (2026): returns HTTP 400 with an empty array for anonymous
  // requests. This is Steam requiring a logged-in session, not a broken
  // endpoint — the extension's own request goes through the user's normal
  // session cookies via the background SW, which this anonymous script has none of.
  const url = 'https://steamcommunity.com/market/pricehistory/?appid=440&market_hash_name=' + encodeURIComponent('Mann Co. Supply Crate Key');
  const r = await fetch(url);
  // Signed in it answers { success, price_prefix, prices: [[date, price, volume], …] }
  // (SE.marketMath.historyPoints).
  assertTruthy(r.status === 200, `expected 200 with a session; anonymous got ${r.status} (expected — needs a logged-in check)`);
});

function assertIncludes(haystack, needle, msg) {
  if (!String(haystack).includes(needle)) throw new Error(msg);
}
function assertTruthy(value, msg) {
  if (!value) throw new Error(msg);
}

async function main() {
  let failed = 0, warned = 0;
  for (const { name, fn, warnOnly } of checks) {
    process.stdout.write(`- ${name} ... `);
    try {
      await fn();
      console.log('OK');
    } catch (e) {
      if (warnOnly) { warned++; console.log('WARN (needs a logged-in session to fully verify)'); }
      else { failed++; console.log('FAIL'); }
      console.log(`  ${e.message}`);
    }
  }
  const hardChecks = checks.length - checks.filter((c) => c.warnOnly).length;
  console.log(`\n${hardChecks - failed}/${hardChecks} checks passed` + (warned ? `, ${warned} need manual verification (see WARN above).` : '.'));
  process.exit(failed ? 1 : 0);
}

main();
