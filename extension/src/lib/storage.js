(function (global) {
  'use strict';
  const SE = global.SteamEnhancer || (global.SteamEnhancer = {});

  const DEFAULTS = {
    // Storefront country for price lookups. Empty = use the country Steam
    // itself reports (see SE.effectiveCountry); set to override.
    countryOverride: '',
    // When set, price panels additionally show the amount converted into this
    // currency (via SE.fx), independent of the Steam storefront's own currency.
    displayCurrency: '',
    // Required for all price/ITAD features as of v1.4.0 — IsThereAnyDeal's v2
    // API now requires a key on every endpoint this extension calls. Free,
    // registered per-application (not a personal credential) at
    // isthereanydeal.com/apps/my/ — we still route it through this field
    // rather than baking one in, since we can't register on your behalf.
    itadApiKey: '',
    showLowestPrice: true,
    showPriceHistory: true,
    showSteamDBLink: true,
    showProtonDB: true,
    showDeckBadge: true,
    showHowLongToBeat: true,
    highlightOwned: true,
    highlightWishlist: true,
    highlightIgnored: true,
    hideOwnedInSearch: false,
    hideIgnoredInSearch: true,
    showReviewBreakdown: true,
    enableMarketTools: true,
    enableInventoryTools: true,
    enableTradeOfferTools: true,
    enableWishlistExport: true,
    enableQuickSell: true,
    showCardSetValue: true,
    showAchievementStats: true,
    showDlcCheck: true,
    showPricePerHour: true,
    showReviewCompare: true,
    showPlayersOnline: true,
    showRegionalPricing: false,
    notifyWishlistDeals: false,
    wishlistDealThreshold: 25,

    // v1.3.0 additions — granular per-feature toggles for things that used to be
    // always-on whenever their parent area (enableMarketTools etc.) was enabled.
    showBundleSavings: true,
    showLiveReviewFilters: true,
    showBestReview: true,
    showReviewBombDetector: true,
    showBuyOrderHelper: true,
    showTradeHistory: true,
    showTileSortGroup: true,
    showStorePriceAlerts: true,
    showFriendsOwnership: false,     // opt-in: needs steamWebApiKey
    showLibraryValue: true,
    showBadgeTracker: true,
    showMediaShortcuts: true,
    notifyFreePromos: false,
    notifyStorePriceAlerts: false,
    // Your own Steam Web API key (https://steamcommunity.com/dev/apikey), used
    // only for the opt-in "owned by friends" lookup. Never baked into the
    // extension, never sent anywhere but api.steampowered.com from your browser.
    steamWebApiKey: '',
    // v1.5.0: alerts during these hours ("HH:MM", may wrap past midnight) go
    // only to the popup's history, without a system notification.
    quietHoursStart: '',
    quietHoursEnd: '',
    // v1.6.0: the floating "SE" badge, and the tools that float beside pages
    // Steam rebuilt in React (library bar, Market Beta panel).
    showFab: true,
    showFloatingTools: true,
    // v2.0.0: your own market history summed per item and month (this browser), the library insights panel
    // (needs steamWebApiKey), and smaller panels and toolbars on Steam pages.
    showMarketLedger: true,
    showLibraryInsights: true,
    compactMode: false,
    // v1.6.0: how many friends "owned by friends" checks (5–100).
    friendsToCheck: 30,
    // v1.6.0: also alert when a wishlisted game's price is within this many
    // percent of its Steam historical low (0 = off).
    alertNearLowPct: 0,
    // v1.6.0: the regions to compare in "Regional prices" ("us, de, pl"…);
    // empty = the built-in set of twelve.
    regionalCountries: '',
    // Applied to every Steam page (common.js). Kept in chrome.storage.local,
    // not sync — see LOCAL_KEYS.
    customCss: ''
  };

  const STORAGE_KEY = 'se_settings_v1';

  // Settings too big for chrome.storage.sync's 8KB-per-item quota, and the
  // API keys (since 2.0.0), live in local storage instead (not synced between browsers). Everything else
  // is one synced object under STORAGE_KEY.
  const LOCAL_KEY = 'se_settings_local_v1';
  const LOCAL_KEYS = ['customCss', 'itadApiKey', 'steamWebApiKey'];
  const split = (obj) => {
    const synced = { ...obj }, local = {};
    for (const k of LOCAL_KEYS) if (k in synced) { local[k] = synced[k]; delete synced[k]; }
    return { synced, local };
  };
  const syncGet = () => new Promise((res) => chrome.storage.sync.get([STORAGE_KEY], (d) => res(d[STORAGE_KEY] || {})));
  const localGet = () => new Promise((res) => chrome.storage.local.get([LOCAL_KEY], (d) => res(d[LOCAL_KEY] || {})));
  const write = (synced, local) => new Promise((res, rej) => chrome.storage.local.set({ [LOCAL_KEY]: local }, () => {
    // Local first: the sync write below drops an old copy of the keys. Quota errors are surfaced, not swallowed.
    if (chrome.runtime.lastError) { rej(new Error(chrome.runtime.lastError.message)); return; }
    chrome.storage.sync.set({ [STORAGE_KEY]: synced }, () => {
      if (chrome.runtime.lastError) rej(new Error(chrome.runtime.lastError.message)); else res();
    });
  }));

  SE.storage = {
    async getAll() {
      // Older versions kept these in sync; a value still there counts until migrate.js moves it.
      const [synced, local] = await Promise.all([syncGet(), localGet()]);
      const { sync: own, local: kept } = SE.migrate.splitSettings(synced, local);
      return { ...DEFAULTS, ...own, ...kept };
    },
    async get(key) {
      const all = await SE.storage.getAll();
      return key ? all[key] : all;
    },
    async set(patch) {
      const raw = await syncGet();
      const next = { ...(await SE.storage.getAll()), ...patch };
      const { synced, local } = split(next);
      // A key a 1.x version synced stays there through 2.0.x (see migrate.js), unless you cleared or changed it
      // just now: a replaced key may be a revoked one, and must not reach a new computer from sync.
      for (const k of SE.migrate.LEGACY_SYNCED) if (raw[k] && (!(k in patch) || patch[k] === raw[k])) synced[k] = raw[k];
      await write(synced, local);
      return next;
    },
    async reset() {
      const raw = await syncGet();
      const { synced, local } = split(DEFAULTS);
      // Reset keeps your keys, so it keeps their synced 1.x copy too (another computer may still read it).
      for (const k of SE.migrate.LEGACY_SYNCED) if (raw[k]) synced[k] = raw[k];
      await write(synced, local);
      return { ...DEFAULTS };
    },
    DEFAULTS,
    LOCAL_KEYS
  };

  // User collections (owned/wishlist/ignored caches built from the dynamic store).
  SE.collections = {
    async set(data) {
      return new Promise((res) => chrome.storage.local.set({ se_collections: { ...data, _ts: Date.now() } }, res));
    },
    async get() {
      return new Promise((res) => chrome.storage.local.get(['se_collections'], (d) => res(d.se_collections || null)));
    }
  };

})(window);
