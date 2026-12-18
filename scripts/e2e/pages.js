// The fake Steam pages and API answers for scripts/e2e. Items, names and ids are invented. Only the parts of Steam's
// markup and globals the extension reads are here.
const demo = require('./demo');
const ITEMS = [
  { id: '101', appid: 730, ctx: 2, name: 'Demo Rifle | Blue Grid', hash: 'Demo Rifle | Blue Grid (Field-Tested)', amount: 1 },
  { id: '102', appid: 730, ctx: 2, name: 'Demo Rifle | Blue Grid', hash: 'Demo Rifle | Blue Grid (Field-Tested)', amount: 1 },
  { id: '103', appid: 730, ctx: 2, name: 'Demo Supply Case', hash: 'Demo Supply Case', amount: 50 },
  { id: '104', appid: 730, ctx: 2, name: 'Demo Knife | Rare', hash: 'Demo Knife | Rare (Factory New)', amount: 1 },
  { id: '105', appid: 730, ctx: 2, name: 'Demo Medal', hash: 'Demo Medal', amount: 1, marketable: false, tradable: false }
];
const jsonIn = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const shell = (title, body, script = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<style>body{margin:0;background:#1b2838;color:#c6d4df;font:13px Arial,sans-serif}main{max-width:1180px;margin:0 auto;padding:16px}
.inv{display:flex;gap:16px}.grid{display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start;width:620px;max-height:900px;overflow:auto}
.itemHolder{width:96px;height:96px;background:#2a3f5a;border:1px solid #3d5a7d;position:relative}.item{display:block;width:100%;height:100%;font-size:11px;color:#dfe9f2}
.info{width:480px;background:#16202d;padding:14px;min-height:300px}h1{font-size:20px}a{color:#66c0f4}.trade_item_box{display:flex;gap:6px;min-height:100px}
</style><script>${script}</script></head><body><main>${body}</main></body></html>`;

function inventory(state) {
  const items = state.items || ITEMS;
  const script = `
    var g_steamID=${jsonIn(state.viewer)}, g_sessionID='e2e-session', g_rgWalletInfo=${jsonIn(state.wallet)};
    var ITEMS=${jsonIn(items)};
    function asset(i){return {assetid:i.id,appid:i.appid,contextid:String(i.ctx),classid:i.id,instanceid:'0',amount:i.amount,
      description:{name:i.name,market_hash_name:i.hash,marketable:i.marketable===false?0:1,tradable:i.tradable===false?0:1,tags:[{category:'Type',localized_tag_name:'Rifle'}],actions:[]}}}
    var g_ActiveInventory={appid:730,contextid:'2',m_owner:{strSteamId:${jsonIn(state.owner)}},m_rgAssets:{},selectedItem:null};
    if(${jsonIn(!!state.partial)}){g_ActiveInventory.m_bFullyLoaded=false;g_ActiveInventory.m_cItems=2000;}
    ITEMS.forEach(function(i){g_ActiveInventory.m_rgAssets[i.id]=asset(i)});
    function sel(id){var a=g_ActiveInventory.m_rgAssets[id];g_ActiveInventory.selectedItem=a;
      document.querySelector('#iteminfo0 h1').textContent=a.description.name;}`;
  const tiles = items.map((i) => `<div class="itemHolder"><div class="item" id="${i.appid}_${i.ctx}_${i.id}" onclick="sel('${i.id}')">${i.name}</div></div>`).join('');
  return shell('Inventory', `<div class="games_list_tab active" id="inventory_link_730">Demo Game</div><section><div id="inventory_pagecontrols"></div></section>
    <div class="inv"><div class="grid" id="inventories">${tiles}</div><div class="info" id="iteminfo0"><h1></h1></div></div>`, script);
}

function trade(state) {
  const t = state.trade || { mine: [ITEMS[0]], theirs: [ITEMS[2]] };
  const node = (i) => `<div class="item" id="item${i.appid}_${i.ctx}_${i.id}" data-i='${JSON.stringify(i).replace(/'/g, '&#39;')}'>${i.name}</div>`;
  // Steam's own structure (from saved copies of today's page): the partner header, then #trade_area with both sides.
  return shell('Trade offer', `<div class="trade_partner_header responsive_trade_offersection top"><div class="trade_partner_headline">This trade:
      <span class="trade_partner_headline_sub">You are trading with <a href="https://steamcommunity.com/profiles/76561190000000002">Demo Partner</a></span></div></div>
    <section><div id="trade_area"><div id="trade_yours"><h3>Your items</h3><div class="trade_item_box"><div id="your_slots">${t.mine.map(node).join('')}</div></div></div>
    <div id="trade_theirs"><h3>Their items</h3><div class="trade_item_box"><div id="their_slots">${t.theirs.map(node).join('')}</div></div></div>
    <div><button id="trade_confirmbtn" onclick="window.confirmed=(window.confirmed||0)+1">Make Offer</button></div></div></section>`, `
    var g_steamID=${jsonIn(state.viewer)}, g_sessionID='e2e-session', g_rgWalletInfo=${jsonIn(state.wallet)};
    ${state.hold ? `var g_daysMyEscrow=${Number(state.hold.mine)}, g_daysTheirEscrow=${Number(state.hold.theirs)};` : ''}
    function bind(){document.querySelectorAll('.item').forEach(function(n){var i=JSON.parse(n.dataset.i);
      n.rgItem={id:i.id,amount:i.amount,name:i.name,market_hash_name:i.hash,marketable:i.marketable===false?0:1,tradable:i.tradable===false?0:1}})}
    document.addEventListener('DOMContentLoaded',bind);`);
}

function marketHome(state) {
  const rows = state.listings.map((l) => `<div class="market_listing_row" id="mylisting_${l.id}">
    <a class="market_listing_item_name_link" href="https://steamcommunity.com/market/listings/730/${encodeURIComponent(l.hash)}">${l.hash}</a>
    <span class="market_listing_price">
      <span><span title="buyer pays">$${l.buyer}</span><br><span title="you receive">(${l.receive ? `$${l.receive}` : '?'})</span></span></span></div>`).join('');
  // Steam's "My market history" rows: + bought, - sold, empty for a listing made or cancelled. The cells are in
  // Steam's own order (taken from a saved copy of the real tab): two date cells, "acted on" first and "listed on"
  // second, then who it was with; the combined date line is what narrow screens show instead.
  const hist = (state.history || []).map((h, i) => `<div class="market_listing_row market_recent_listing_row" id="history_row_${i}_event_1">
    <div class="market_listing_left_cell market_listing_gainorloss">${h.sign}</div>
    <img id="history_row_${i}_event_1_image" class="market_listing_item_img" alt="">
    <div class="market_listing_right_cell market_listing_their_price"><span class="market_table_value"><span class="market_listing_price"> ${h.price} </span></span></div>
    <div class="market_listing_right_cell market_listing_listed_date can_combine"> ${h.date} </div>
    <div class="market_listing_right_cell market_listing_listed_date can_combine"> ${h.listed || h.date} </div>
    <div class="market_listing_right_cell market_listing_whoactedwith"><div class="market_listing_whoactedwith_name_block"></div></div>
    <div class="market_listing_item_name_block"><span id="history_row_${i}_event_1_name" class="market_listing_item_name">${h.name}</span><br><span class="market_listing_game_name">Demo Game</span>
      <div class="market_listing_listed_date_combined">Listed: ${h.listed || h.date}</div></div></div>`).join('');
  return shell('Market', `<section><div id="tabContentsMyListings">${rows}</div></section>
    ${state.history ? `<div id="tabContentsMyMarketHistory"><div id="tabContentsMyMarketHistoryRows">${hist}</div></div>` : ''}<div id="mainContents"></div>`,
    `var g_steamID=${jsonIn(state.viewer)}, g_sessionID='e2e-session', g_rgWalletInfo=${jsonIn(state.wallet)};`);
}

function storeApp(state, appid) {
  const g = demo.game(appid), v = demo.priceOf(g, state.country);
  return shell(`${g.name} on Steam`, `<div id="application_config" data-userinfo='{"country_code":"${state.country}"}'></div>
    <div id="appHubAppName" class="apphub_AppName">${g.name}</div><section><div class="rightcol"><div class="game_meta_data"></div></div></section>
    <div id="userReviews">
      <div class="user_reviews_summary_row" data-tooltip-html="71% of the 210 user reviews in the last 30 days are positive."><div class="subtitle">Recent Reviews:</div><span class="game_review_summary">Mostly Positive</span></div>
      <div class="user_reviews_summary_row" itemprop="aggregateRating" data-tooltip-html="${g.pct}% of the 12,345 user reviews for this game are positive."><div class="subtitle">All Reviews:</div><span class="game_review_summary">Very Positive</span><meta itemprop="reviewCount" content="12345"></div>
    </div>
    <div class="page_content"><div id="app_reviews_hash" class="app_reviews_area"><div data-featuretarget="appreviews"></div></div></div>
    <div class="game_area_purchase"><meta itemprop="priceCurrency" content="${v.currency}"><div class="game_purchase_price">${demo.text(v.now, v.currency)}</div></div>`,
  `var g_steamID=${jsonIn(state.viewer)};`);
}

function wishlist(state) {
  return shell('Wishlist', `<script id="valve-ssr-data" type="application/json">{"country_code":"${state.country}"}</script><section><div id="StoreTemplate"><p>Steam's own wishlist</p></div></section>`);
}
function library() {
  return shell('Games', `<section id="lib">${demo.GAMES.slice(0, 2).map((g) => `<a href="https://store.steampowered.com/app/${g.id}/">${g.name}</a>`).join('<br>')}</section>`);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const usd = (cents) => `$${(cents / 100).toFixed(2)}`;

async function handle({ entry: e, state, json, send, html }) {
  const p = e.path, q = e.query;
  if (e.host === 'steamcommunity.com') {
    if (/\/inventory\/?$/.test(p)) return html(inventory(state));
    if (/\/games\/?$/.test(p)) return html(library());
    if (p.startsWith('/tradeoffer/')) return html(trade(state));
    if (p === '/market/' || p === '/market') return html(marketHome(state));
    if (p === '/market/priceoverview/') {
      if (state.priceDelay) await wait(state.priceDelay);
      if (state.overview === 429) return send(429, 'application/json', 'null', { 'retry-after': String(state.retryAfter || 0) });
      if (state.overview === 'html') return html('<html><body>Sorry</body></html>');
      const v = state.prices[q.get('market_hash_name')];
      const fmt = state.money || usd;
      return json(v ? { success: true, lowest_price: fmt(v.low), ...(v.median ? { median_price: fmt(v.median) } : {}), volume: '10' } : { success: true });
    }
    if (p === '/market/orderbook') {
      const b = state.books[JSON.parse(q.get('qp'))[1]];
      if (state.overview === 429) return send(429, 'application/json', 'null');
      return json(b ? { data: { success: true, data: { eCurrency: b.currency || 1, amtMaxBuyOrder: b.buy, amtMinSellOrder: b.sell, cBuyOrders: 5, cSellOrders: 5 } } } : { data: { success: false } });
    }
    if (p === '/market/sellitem/') {
      if (state.sellDelay) await wait(state.sellDelay);
      const a = new URLSearchParams(e.body);
      const it = (state.items || ITEMS).find((i) => i.id === a.get('assetid'));
      if (state.sell.lists && it) state.listings.push({ id: String(9000 + state.listings.length), assetid: it.id, hash: it.hash, amount: Number(a.get('amount')), price: Number(a.get('price')), buyer: '1.15', receive: '1.00' });
      return state.sell.text ? send(state.sell.status, 'text/html', state.sell.text) : json(state.sell.json, state.sell.status);
    }
    if (p.startsWith('/market/removelisting/')) return json([]);
    if (p === '/market/mylistings' || p === '/market/mylistings/') {
      return json({ success: true, total_count: state.listings.length, listings: state.listings.map((l) => ({ listingid: l.id, price: l.price, time_created: Math.floor(Date.now() / 1000), asset: { appid: 730, contextid: '2', id: l.assetid, amount: String(l.amount), market_hash_name: l.hash } })), listings_to_confirm: [] });
    }
    // Today's item page: a React app with a short code in its address; the item's name is only in the page data.
    if (p === '/market/listings/730/G18F91F3004') {
      const data = { route: '/market/listings/:appid/:name/:bucket?', loaderData: [JSON.stringify({ steamid: '0' }), 'true',
        JSON.stringify({ success: true, appid: 730, initialSelectedBucketID: 'Demo Supply Case', buckets: [{ bucket_id: 'Demo Supply Case' }], listingQuery: { appid: 730, strItemName: 'G18F91F3004' } })] };
      return html(shell('Demo Supply Case - Steam Community Market', `<script type="application/json" id="valve-ssr-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
        <div id="CommunityTemplate" data-react-nav-root="CommunityTemplate"><h1>Steam Community Market</h1></div>`));
    }
    if (p.startsWith('/market/listings/')) return html(shell('Item', `<div class="market_listing_largeimage"></div>
      <div class="market_listing_row" id="mylisting_1"><span class="market_listing_price">$9.00</span></div>
      <div class="market_listing_row" id="mybuyorder_2"><span class="market_listing_price">5 @ $1.00</span></div>
      <div id="searchResultsRows"><div class="market_listing_row"><span class="market_listing_price market_listing_price_with_fee">$1.15</span></div></div>`));
    return html(shell('Profile', '<div class="profile_header"></div>'));
  }
  if (state.notJson && state.notJson.test(e.host + p)) return html('<html><body>Sign in</body></html>');
  const a = demo.answer(e, state);
  if (a) return json(a, a.__status);
  if (e.host === 'store.steampowered.com') {
    if (p === '/dynamicstore/userdata/') return json({ rgOwnedApps: state.owned || [], rgOwnedPackages: [], rgWishlist: [10], rgIgnoredApps: {}, rgFollowedApps: [] });
    if (p.startsWith('/wishlist/')) return html(wishlist(state));
    if (p.startsWith('/app/')) return html(storeApp(state, p.split('/')[2]));
    return html(shell('Store', ''));
  }
  if (/\.(png|ico|jpg)$/.test(p)) return send(404, 'text/plain', '');
  return json({}, 404);
}
module.exports = { handle, ITEMS };
