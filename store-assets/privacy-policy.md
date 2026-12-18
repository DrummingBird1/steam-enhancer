# Privacy Policy — Steam Enhancer

_Last updated: December 2026 (version 2.0.0)_

Steam Enhancer ("the extension") is a free, open-source extension for Chrome, Edge and Firefox that enhances the Steam Store and Steam Community websites. This document explains exactly what data the extension does — and does not — handle.

## TL;DR
- We receive nothing: the extension has no server, and it does **not** collect or sell personal data.
- To show prices and ratings, your browser asks the services listed below directly. For example, the number of the game you are viewing goes to IsThereAnyDeal (with your key) and ProtonDB.
- It does **not** use any analytics service.
- It runs **only** on Steam-owned domains and a small list of public price/info APIs listed below.
- Your settings and data live in your own browser. Switches and similar settings are synced by your browser if you turned sync on; API keys, notes, targets and histories are not.

## What data the extension processes locally

| Data | Purpose | Where it lives |
|---|---|---|
| Your settings (toggles, country, deal threshold, quiet hours) | Remember your preferences | `chrome.storage.sync` (synced across your browser profile by the browser's maker, if sync is on) |
| Your custom CSS | Apply your own styles to Steam pages | `chrome.storage.local` (this browser only) |
| Cached price/API responses | Avoid re-fetching the same data | `chrome.storage.local`, expires per-entry |
| Your owned / wishlisted / ignored app IDs | Highlight rows on store pages | `chrome.storage.local`, refreshed from Steam's own `dynamicstore/userdata` endpoint while you're logged in to Steam |
| API keys you paste in Options (IsThereAnyDeal, Steam Web API; both optional) | Prices from IsThereAnyDeal; "owned by friends", your achievement progress and your library's game count and playtime from Steam | `chrome.storage.local` (this browser only, since 2.0.0). Keys that an older version kept in `storage.sync` are copied to this browser on update; that synced copy stays until you clear the key or a later version removes it, so another computer that has not updated yet keeps working |
| Local trade history, price-target alerts, notes, hidden games, prices seen on store pages, library/inventory snapshots, alert history, private item notes, games you muted, and short notes of which tool could not find its place on which kind of Steam page (the tool's name and the page type, never an address or id) | Power the trade-history, price-alert, price-chart, notification-center, value-over-time, item-note, mute and "Report a problem" features | `chrome.storage.local`, built entirely from pages you've visited in your own browser |
| Rows of your own market history that you opened on Steam (item, game, price, month, buy or sell), and the wishlist prices of your last visit | The market ledger and "cheaper since your last visit" | `chrome.storage.local`, read from Steam pages you opened. Nothing is requested for them, and the ledger can be deleted with one button |
| Hours per game learned on store pages (your own, or the reviewers' median), and the marks you put on games in the backlog board (finished, set aside) | Price per hour on store pages and in the wishlist; the backlog board | `chrome.storage.local` (this browser only). Hours are kept for the last 600 games you opened |
| Your Steam wallet currency and storefront country | Show and compare prices in the right currency | `chrome.storage.local`, read from the Steam pages you visit |

Apart from the requests listed below, none of this leaves your browser through the extension. The Options page can export it to a backup file on your own computer, only when you click Export; API keys are left out unless you tick the box for them.

## Network requests the extension makes

The extension makes direct browser requests (no proxy server) to the following endpoints, and only when relevant:

| Endpoint | When | What is sent |
|---|---|---|
| `store.steampowered.com`, `steamcommunity.com` (including the review histogram, one page of a game's reviews for price per hour, the review filter and the most helpful review, and the store's list of specials) | While you're on Steam pages. The list of specials also every two hours, if you turned on the free-promotion alert | Your normal Steam cookies (same as the page itself) |
| `api.isthereanydeal.com` | When you view a store page, search results or a wishlist, or when a price/deal alert check runs | The Steam app ID(s), your selected country code, and **your own free ITAD API key** (required by IsThereAnyDeal as of v1.4.0 — registered per-application at isthereanydeal.com/apps/my/, not a personal credential; entered by you in Options, never baked into the extension) |
| `api.steampowered.com` (player count, achievements) | When you view a store app page | Steam app ID |
| `api.steampowered.com` (GetWishlist, StoreBrowse GetItems) | When you open a wishlist page | The wishlist owner's public Steam ID, app IDs, your country and language |
| `api.steampowered.com` (GetFriendList, GetOwnedGames, ResolveVanityURL, GetPlayerAchievements) | Only if you supply your own API key ("owned by friends", your achievement progress, your library) | Your API key, your Steam ID (on someone else's games page: that person's public ID or profile name), and up to 100 of your friends' Steam IDs (30 by default; you choose in Options) — sent straight to Steam, not to us |
| `steamcommunity.com/market` (prices, order book, price history) | When you press a price button on a market or inventory page, rest the pointer on an inventory item, or open a trade offer (its items are priced without a press) | The item's name and game, with your Steam session |
| `steamcommunity.com/market` (remove a listing) | Only when you press Remove on one of your listings and then confirm | The number of that listing, with your Steam session. The extension has no request that lists an item for sale |
| `open.er-api.com` | Currency converter / display-currency conversion | Currency codes only |
| `protondb.com` | When you view a store app page | Steam app ID |
| `steamdb.info`, `howlongtobeat.com`, `steamcharts.com`, `barter.vg`, `steamladder.com`, `steamrep.com`, `backpack.tf`, `steamid.uk`, `csfloat.com`, `steamspy.com`, `steamgifts.com`, `steamtrades.com`, `isthereanydeal.com` | Only when you click those links, or choose a lookup in the right-click menu | What the address itself contains: a game number, the Steam ID of the profile, trade partner or inventory owner, an item, or the text you selected for the lookup |

## Report a problem

Options → Help & report shows a short diagnostic text (the extension version, your browser version and system, your UI language, which settings differ from the defaults, whether a key is set — never the keys themselves — and which tool could not find its place on which kind of page). It is shown in full on the page and is only copied when you click Copy report; the extension sends it nowhere. What you paste into a GitHub issue is up to you.

The extension does not send your persona name, email or account credentials anywhere. It sends your Steam ID only to Steam's own API, for the features in the table above. A link you click yourself can contain a Steam ID, as listed there.

## Notifications

The optional wishlist-deal, price-alert and free-promo alerts use the browser's notifications to show local desktop notifications, and are also listed in the toolbar popup. No notification text is sent anywhere — they are generated in your browser.

## Permissions

Each permission requested by the extension is justified in `store-assets/description.md`. We follow the principle of least privilege.

## Children

The extension is not directed at children under 13. It does not knowingly collect data from anyone.

## Changes

If this policy changes in a meaningful way, the version number in `manifest.json` will be bumped and the change will be documented in the GitHub repository.

## Contact

Open an issue on the GitHub repository linked from the store listing.
