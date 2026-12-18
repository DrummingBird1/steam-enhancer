# Store listing: Steam Enhancer (English)

Used for the Chrome Web Store, Firefox Add-ons (AMO) and Microsoft Edge Add-ons. What differs between the stores is at the end.

## Name
Steam Enhancer

## Short description (132 characters max)
Clear Steam prices: price history, regional prices, a wishlist table, what you get after market fees, and trade offer changes.

## Detailed description

**Steam Enhancer** shows you the numbers behind a price on Steam: whether a discount is really a low, what is worth buying from your wishlist, what you would receive after the market fee, and what changed in a trade offer.

It shows and calculates. It does not buy, sell, list items or accept trades for you. Free, open source, no ads, no account, no telemetry.

### Prices
• The lowest price right now and Steam's historical low
• A price chart of up to three years: hover for date and price
• Regional prices converted to your currency, cheapest first (off until you turn it on)
• Price alerts with a currency, set on the game page or in the wishlist and checked while your browser is open (off until you turn them on)
• How long the current price has held and when it last dropped

Cross-store prices, historical lows, the full chart, how long a price has held, and price and deal alerts come from IsThereAnyDeal and need a free API key of your own: register an app at isthereanydeal.com/apps/my/ and paste its key into Options. The other tools work without it.

### Wishlist
• One table for the whole wishlist: price, discount, historical low, reviews, Steam Deck status, your alert price
• Totals: cost now against full price, games on sale, at their low or at your target
• Search, sort, filter, and export to CSV or JSON
• What got cheaper since you last opened the wishlist in this browser
• Several deals at once come as one notification that lists them; sort by the lowest price seen and by price per hour

### Store pages
• Steam Deck status and ProtonDB rating
• Price per hour: from your own hours when you own the game, otherwise from the median playtime of the reviews on the page. It says which
• Recent and all-time reviews side by side
• Review breakdown, a sign of possible review bombing, a live review filter
• Achievement statistics, players online, private notes per game
• Highlight games you own, want or ignore, and hide those you don't want to see

### Market and inventory
• What you would receive after Steam's fee, using the fee rules of the wallet on the page
• Sell desk: pick items, set a quantity and a price, and see what the buyer pays, the fee and what is left for you. An item without a market price shows "unknown", never a made-up amount
• Check which of your listings are still the cheapest. Remove one at a time, after a question with its name and price
• Inventory value that says how many items were really priced
• Market ledger: the rows of your own market history that you open, summed per item and per month with fees, and a CSV export. Kept only in this browser
• Price chart, order book helper, duplicates, private notes per item

### Trade offers
• Values for both sides, multiplied by quantity, with items that have no price counted separately
• What changed since you looked, including an item replaced by another copy with the same name
• Both sides side by side: items, known value and how many days Steam would hold the items, as the trade page says
• Hold-to-unlock on Steam's confirm button. A change in the offer locks it again

### Also
• Library insights with your own Steam Web API key: a backlog board you can sort and mark (finished, set aside), most played, what to play next, CSV export
• After each update a page with what is new, and a short summary in the toolbar popup
• Alert history in the toolbar popup, with quiet hours
• Settings with search, presets, backup and restore, and keyboard shortcuts
• A problem report you can read and copy. It is not sent anywhere
• Works with the keyboard. English, Hebrew (right to left), Russian, German and Portuguese (Brazil)

### What is sent, and where
There is no server of ours. Your browser asks these services directly, only for what you are looking at or have an alert on:
• Steam: the pages and prices you look at, with your normal Steam session
• IsThereAnyDeal: the game and your country, with your key
• ProtonDB: the game number
Some links open another site, and some of those addresses contain a Steam ID or a game number. They are opened only when you click them.
• open.er-api.com: the name of a currency, for exchange rates
Your keys, notes, targets and trade history are stored in this browser. Switches and similar settings sync through your browser profile if you have sync on.

### Good to know
Prices can be late or missing, so check the amount in Steam's own window before you confirm anything. Steam's rules apply to everything you do on Steam, with or without an extension. We have no affiliate links of our own; links from IsThereAnyDeal may carry theirs.

Open source under the MIT license: https://github.com/DrummingBird1/steam-enhancer

---

**Unofficial.** Not affiliated with, endorsed by or sponsored by Valve Corporation, IsThereAnyDeal, Augmented Steam or Steam Inventory Helper. "Steam" is a trademark of Valve Corporation.

Steam Enhancer is built with the help of AI and reviewed by the developer.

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
| Long text | Detailed description, plain text | Same text; AMO accepts Markdown | Same text, plain text |
| Extra image | Promo tiles 440×280 and 1400×560 | none | Logo 300×300, same promo tiles |
| Tested on | Chromium | Firefox desktop. Android is not declared | Edge |
