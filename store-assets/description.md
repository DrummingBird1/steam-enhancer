# Store listing: Steam Enhancer (English)

Used for the Chrome Web Store, Firefox Add-ons (AMO) and Microsoft Edge Add-ons. What differs between the stores is at the end.

## Name
Steam Enhancer

## Short description (132 characters max)
Clear Steam prices: price history, regional prices, a wishlist table, what you get after market fees, and trade offer changes.

## Detailed description

The full text, ready to paste into Chrome, Edge and AMO as it is (plain text, no Markdown), is [`descriptions/en.txt`](descriptions/en.txt). Every language has its own file in [`descriptions/`](descriptions); `node scripts/check-descriptions.js` checks that each locale has one, with all links and no Markdown.

## Store form fields

The same addresses in every store and language:

| Field | Chrome Web Store | Edge Add-ons | Firefox (AMO) | URL |
|---|---|---|---|---|
| Website | Homepage URL | Website | Homepage | https://solvaris-website.pages.dev/projects/steam-enhancer/ |
| Support | Support URL | Support website | Support site | https://github.com/DrummingBird1/steam-enhancer/issues |
| Privacy policy | Privacy policy URL (Privacy practices tab) | Privacy policy URL | Privacy policy (paste the text of `privacy-policy.md`) | https://github.com/DrummingBird1/steam-enhancer/blob/main/store-assets/privacy-policy.md |

The description text itself also carries these, plus the Solvaris site and Ko-fi, Buy Me a Coffee and Patreon.

## What's new in 2.0.0
• Quick sell, instant sell and selling many items at once are gone. The new sell desk only calculates, and you sell in Steam's own window. The old buttons could list at a wrong price when a price was missing, or list a whole stack
• Trade offers show what changed since you looked, and items without a price are no longer counted as zero
• API keys stay in this browser and are left out of backups unless you ask. Price targets remember their currency

## Category
Chrome: Shopping (the current category is Productivity; changing it is the owner's decision). Firefox: Shopping. Edge: Shopping.

## Single purpose (Chrome form)
Show clear price information on Steam's own pages: price history and comparison in the store and wishlist, fees on the market, and values and changes in trade offers.

## Permission justifications

| Permission | Why |
|---|---|
| `storage` | Keeps settings (synced through the browser profile), and, in this browser only, API keys the user pastes, notes, alert targets, histories and a cache of answers. |
| `alarms` | Runs the optional background checks (wishlist deals, price alerts, free promotions) and cleans the cache. |
| `contextMenus` | Right-click on selected text to look it up on IsThereAnyDeal, SteamDB or ProtonDB in a new tab. |
| `notifications` | Desktop alerts for deals and price targets, only after the user turns them on. |
| `*.steampowered.com`, `*.steamcommunity.com` | The pages the extension adds information to, and Steam's own store, wishlist and market data for them. |
| `api.steampowered.com` | Public Steam Web API: wishlist, store details, player counts, achievements. With the user's own key: friends who own a game, own achievements and library. |
| `api.isthereanydeal.com` | Cross-store prices, historical lows and price history, with the user's own key. |
| `*.protondb.com` | The public Linux / Steam Deck rating of the game on the page. |
| `open.er-api.com` | Exchange rates for regional prices, display currency and the currency converter. |

Remote code: none. All scripts are in the package.

## Data disclosure (the same answers in every store)

The extension has no server and the developer receives nothing. Data goes from the browser straight to the services above, only for the features described.

| Question | Answer |
|---|---|
| Personally identifiable information, health, location, personal communications | Not collected |
| Financial and payment information | Not collected. Market prices and the wallet's currency are read from the page to calculate, and stay in the browser |
| Authentication information | API keys the user pastes are stored in this browser and sent only to the service that issued them (IsThereAnyDeal or Steam) |
| Web history / browsing activity | The number of the Steam game being viewed is sent to IsThereAnyDeal (with a key) and ProtonDB to get its price and rating |
| Sold to third parties, used for unrelated purposes or for credit decisions | No |

Firefox declares `browsingActivity` as required in the manifest.

## Notes for reviewers

No build step, no minified code and no remote code: the package is the source, as in the public repository.

To test without an account: open any game page on store.steampowered.com and a public wishlist. The panel shows regional prices (turn on in Options), the Steam Deck status and the ProtonDB rating. Cross-store prices and the long chart need a free IsThereAnyDeal key.

To test the inventory, market and trade parts you need a signed-in Steam account. **Nothing has to be sold or traded**: in your own inventory choose "Select items", tick an item and press "Open sell desk". It only calculates. The extension contains no request that lists an item for sale (`scripts/check-manifest.js` fails if one appears). The one change it can make on the market is removing one of your own listings, after you press Remove and confirm its name and price.

`src/content/page-bridge.js` runs in the page's own context to read Steam's inventory and wallet objects. It accepts a fixed list of named operations and evaluates nothing.

## Differences between stores

| | Chrome | Firefox (AMO) | Edge |
|---|---|---|---|
| Package | `steam-enhancer-chrome-vX.Y.Z.zip` | `steam-enhancer-firefox-vX.Y.Z.zip` | `steam-enhancer-edge-vX.Y.Z.zip` |
| Short text | Short description above | Summary: same text | Short description: same text |
| Long text | `descriptions/<locale>.txt` | Same file (plain text shows as is) | Same file |
| Extra image | Promo tiles 440×280 and 1400×560 | none | Logo 300×300, same promo tiles |
| Tested on | Chromium | Firefox desktop. Android is not declared | Edge |
