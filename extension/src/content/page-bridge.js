// Runs in the page's own JS world ("world": "MAIN" in manifest.json), where
// Steam's globals live (g_ActiveInventory, g_rgWalletInfo, UserYou, …).
// Content scripts call it via SE.pageCall(op, args) — a postMessage round-trip.
//
// Until 1.4.x the extension injected inline <script> elements with stringified
// functions instead, which only worked because Steam's CSP happens to allow
// 'unsafe-inline'. This file is a fixed list of named operations: nothing is
// eval'd, and it only does what the page's own scripts could already do with
// the user's session.
(function () {
  'use strict';
  if (window.__seBridgeInstalled) return;
  window.__seBridgeInstalled = true;

  const count = (v) => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? n : null; };

  const ops = {
    steamId: () => window.g_steamID || null,

    // The live wallet's price rules. Never remembered between pages.
    wallet: () => {
      const w = window.g_rgWalletInfo;
      if (!w) return null;
      const pick = {};
      for (const k of ['wallet_currency', 'wallet_market_minimum', 'wallet_currency_increment', 'wallet_fee_percent', 'wallet_publisher_fee_percent_default']) pick[k] = w[k] ?? null;
      return { info: pick };
    },

    walletCurrency: () => (window.g_rgWalletInfo && window.g_rgWalletInfo.wallet_currency) || null,

    // Items of the inventory currently shown. contextid matters: game items
    // live in context 2, Steam's own items (appid 753) in context 6.
    // Steam loads a big inventory in parts. `all` asks Steam's own loader for the rest (at most 20 s); `complete` says
    // whether everything is here, and `total` how many items Steam counts.
    inventoryItems: async ({ all }) => {
      const inv = window.g_ActiveInventory;
      if (!inv) return null;
      if (all && inv.m_bFullyLoaded === false && typeof inv.LoadCompleteInventory === 'function') {
        await Promise.race([Promise.resolve(inv.LoadCompleteInventory()).catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
      }
      const toItem = (asset, d, contextid) => ({
        id: asset.assetid || asset.id, classid: asset.classid, instanceid: asset.instanceid,
        // null when the page doesn't say: never assumed to be one.
        amount: count(asset.amount), appid: String(asset.appid || inv.appid),
        contextid: String(asset.contextid || contextid || inv.contextid || ''),
        market_hash_name: d.market_hash_name, name: d.name,
        tradable: !!d.tradable, marketable: !!d.marketable,
        market_fee: d.market_fee ?? null, icon: typeof d.icon_url === 'string' ? d.icon_url : null,
        tags: (d.tags || []).map((t) => ({ category: t.category, name: t.localized_tag_name || t.name })),
        actions: d.actions || []
      });
      let items = null;
      if (inv.m_rgAssets && Object.keys(inv.m_rgAssets).length) {
        // Current inventory code: CAsset objects carrying their own description.
        // m_rgAssets also holds empty placeholders for unfilled grid slots.
        items = Object.values(inv.m_rgAssets).filter((a) => a && a.assetid && a.description)
          .map((a) => toItem(a, a.description, a.contextid));
      } else if (inv.rgInventory) {
        // Older/partial inventories: assets and descriptions in separate maps.
        items = Object.values(inv.rgInventory).map((it) =>
          toItem(it, inv.rgDescriptions[it.classid + '_' + it.instanceid] || {}, inv.contextid));
      }
      if (!items) return null;
      return { items, complete: inv.m_bFullyLoaded !== false, total: count(inv.m_cItems), owner: (inv.m_owner && inv.m_owner.strSteamId) || null, viewer: window.g_steamID || null };
    },

    // Who the open trade offer is with, when the page says so.
    tradePartner: () => String(window.g_ulTradePartnerSteamID || (window.UserThem && window.UserThem.strSteamId) || '') || null,

    // Both sides of the trade offer being composed or viewed.
    tradeItems: () => {
      const collect = (slotsId) => {
        const items = [];
        document.querySelectorAll(`#${slotsId} .item`).forEach((node) => {
          // item<appid>_<contextid>_<assetid>
          const m = node.id && node.id.match(/item(\d+)_(\d+)_(\d+)/);
          if (!m) return;
          const [, appid, contextid, assetid] = m;
          // Steam's item elements carry their item (rgItem) — the only source
          // for an offer you received, where the partner's inventory isn't
          // loaded. Otherwise look it up in the loaded inventory.
          const own = node.rgItem || null;
          let desc = node.rgItem && node.rgItem.description ? node.rgItem.description : node.rgItem || null;
          if (!desc || !desc.market_hash_name) {
            const user = slotsId === 'your_slots' ? window.UserYou : window.UserThem;
            const inv = user && user.getInventory && user.getInventory(appid, contextid);
            const asset = inv && inv.rgInventory && inv.rgInventory[assetid];
            desc = (asset && inv.rgDescriptions[asset.classid + '_' + asset.instanceid]) || desc;
          }
          items.push({
            appid, contextid, assetid,
            // Copies of a stack in this offer: only the slot's own item says it. The inventory's amount is what is left
            // of the whole stack. null when the page doesn't say.
            amount: own && !own.unknown ? count(own.amount) : null,
            loading: !own || !!own.unknown,
            tradable: desc && desc.tradable != null ? !!Number(desc.tradable) : null,
            name: (desc && desc.name) || '',
            market_hash_name: (desc && desc.market_hash_name) || '',
            marketable: desc && desc.marketable != null ? !!Number(desc.marketable) : null
          });
        });
        return items;
      };
      return { your: collect('your_slots'), their: collect('their_slots') };
    },

    // The item currently open in the inventory's detail pane.
    selectedItem: () => {
      const a = window.g_ActiveInventory && window.g_ActiveInventory.selectedItem;
      if (!a) return null;
      const d = a.description || {};
      return {
        id: String(a.assetid || a.id), appid: String(a.appid), contextid: String(a.contextid),
        amount: count(a.amount), name: d.name, market_hash_name: d.market_hash_name,
        marketable: !!d.marketable
      };
    },

      // Days the items would be held after accepting, as Steam's trade page says (null when it doesn't).
    tradeHold: () => {
      const n = (v) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : null);
      return { mine: n(window.g_daysMyEscrow), theirs: n(window.g_daysTheirEscrow) };
    },

    // Take one of the user's own listings off the market.
    removeListing: async ({ listingid }) => {
      if (!/^\d+$/.test(String(listingid))) throw new Error('bad listing id');
      const resp = await fetch(`/market/removelisting/${listingid}`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: new URLSearchParams({ sessionid: window.g_sessionID })
      });
      return { ok: resp.ok, status: resp.status };
    }
  };

  window.addEventListener('message', async (ev) => {
    if (ev.source !== window || !ev.data || typeof ev.data.__se_req !== 'string') return;
    const { __se_req: id, op, args } = ev.data;
    let reply;
    try {
      reply = Object.hasOwn(ops, op) ? { ok: true, result: await ops[op](args || {}) } : { ok: false, error: `unknown op ${op}` };
    } catch (e) {
      reply = { ok: false, error: String(e) };
    }
    window.postMessage({ __se_id: id, ...reply }, location.origin);
  });
})();
