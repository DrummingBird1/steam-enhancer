# Changelog

All notable changes to Steam Enhancer are documented here. Versions follow the
`version` field in `extension/manifest.json`.

## [Unreleased]

### Added
- A website for the extension in `site/` (English, and Hebrew in `he/`): what it does with the store
  screenshots, install links, privacy and changelog pages made from `store-assets/privacy-policy.md` and
  `CHANGELOG.md`. `scripts/build-site.js` builds it, `tests/site-test.js` checks it, and
  `.github/workflows/pages.yml` publishes it to GitHub Pages from `main`. No scripts, cookies or analytics.

### Changed
- Repository layout: the extension (`manifest.json`, `src/`, `icons/`, `_locales/`) is now in `extension/`, the
  tests in `tests/`, and the other documents in `docs/` (translated READMEs in `docs/readme/`). The packages
  are unchanged.
- Store assets: the store icon and Edge logo moved to `store-assets/icon/`, the English listing from
  `store-assets/description.md` to `store-assets/listing/en.md` beside the other languages, and the README
  describes the layout and the demo videos. Every `listing/<lang>.md` now holds the full description and the
  current "what's new" lines (copied from `descriptions/` by `check-descriptions.js --write`, which fails when
  a copy is out of date).

## [2.0.0] — Clear Deal

Steam Enhancer now shows and calculates; it no longer lists anything for sale.
What was checked and how is in `docs/PLAN-2.0.0.md`. Nothing was checked in a
signed-in Steam account yet; `docs/TESTING-2.0.0.md` is the list for that.

### Removed
- **Quick sell, instant sell, selling several items at once and list-at-median.**
  With a missing market price they could use 0.03, and one click could list a
  whole stack. The extension no longer contains any request that lists an item.
- Removing a whole selection of listings at once.
- The "what's new" box on Steam pages: the what's-new page replaces it.

### Added
- **Sell desk** (inventory): the cheapest listing, the highest buy order, what
  the buyer would pay, the fee and what you would receive, with the quantity in
  plain sight (1, not the whole stack). You sell in Steam's own window.
- **Trade offers: what changed since you looked**, including an item replaced by
  another copy with the same name. A change locks Steam's button again.
- **Firefox and Edge packages** next to the Chrome one, from the same commit.
- A new icon: an S drawn as a price step line, with a plus. Simpler drawings at
  16 and 32 px keep it sharp in the toolbar.
- The library page counts all games and playtime with your own Steam Web API key.
- The popup says when the browser has taken away access to Steam, and offers to
  allow it again.
- Prices and lows from IsThereAnyDeal carry a visible link to it.
- **What's new after every update.** Each update, a patch too, opens a page
  from the package with what is new, changed and fixed, and the toolbar popup
  shows a short summary until you close it. A first install opens a welcome
  page. The popup, the settings and that page link to the project page and
  to Ko-fi, Buy Me a Coffee and Patreon.
- **Wishlist: cheaper since your last visit**, kept in this browser, and a
  minimum discount filter.
- **Market ledger**: the rows of your own market history that you open are
  summed per item and per month, with fees from your wallet's rules and a CSV
  export. Kept in this browser; nothing is requested for it.
- **Library insights** with your own Steam Web API key: backlog, most played,
  what to play next and a CSV export.
- Trade offers show both sides side by side: items, known value and how many
  days Steam would hold them.
- Compact mode (Settings, Advanced).
- **Price per hour** on store pages: from your own hours when you own the game
  (your Steam Web API key), otherwise from the median playtime of the
  reviewers in one page of Steam's reviews. It says which. The wishlist can
  sort by it for games whose page you opened, and by the lowest price seen.
- **Recent and all-time reviews side by side** on store pages, with the
  difference when it is 5 points or more.
- **Wishlist deal digest**: several new deals in one check make one
  notification that lists them, instead of one per game.
- **Backlog board** in the library insights: never played, under an hour,
  played this year, finished and set aside. Sort it, and mark a game finished
  or set aside; the marks stay in this browser and go into the CSV.
- **Keyboard shortcuts** in Settings: the current ones, and a button to change
  them. Their names are now translated.
- The market ledger dates every row: the year comes from the order of the
  rows (newest first), and month names are read in English, German, Russian,
  Portuguese and Hebrew.

### Changed
- **API keys stay in this browser.** They are copied to local storage on
  update, and a backup leaves them out unless you tick the box for it. A key
  that 1.x had already put in synced storage stays there for now, so another
  computer that has not updated yet keeps its keys; clearing the key removes
  that copy, and a later version removes it for good.
- **Price targets remember their currency.** A target in another currency than
  the store's is paused and says so, instead of being compared as a bare number.
- Market prices, game prices, IsThereAnyDeal and friends' libraries each have a
  queue with a pause between requests. When one of them asks to slow down, its
  queue waits, also after the extension restarts, and the page says until when. Tile prices in the inventory load only when you ask for them.
- Inventory value is the sum of the prices Steam gave ("priced 37 of 412"), not
  an estimate from 25 items.
- My listings: one press removes one listing, after a question with its name and
  price.
- The hold button works with mouse, touch, Space and Enter, and opens Steam's
  button only when you let go.
- The Ko-fi link (popup, settings, what's-new page, README) points to
  `https://ko-fi.com/solvaris1`, the same page as the Solvaris site.
- Store pictures: the English set moved to `store-assets/localized/en/`, next to
  the other four languages; the icon and the Edge logo stay in `store-assets/`.

### Fixed
- Market item pages: the tools ask about the right item again. Steam now puts a
  short code in the address of an item page instead of its name; the name is
  now read from the page itself.
- The trade summary sits above both sides of the trade again, as it did on
  Steam's older trade page.
- Wishlist, price-target and free-game checks and cache clean-up run on time.
  Every browser start used to restart their clocks, so a browser used for less
  than an hour at a time never checked.
- When local storage gets full, old cached answers make room. Your notes,
  targets and histories are no longer the ones that fail to save.
- Several store tabs opened at once no longer overwrite each other's price
  history or hours played.
- Going back to an older version no longer opens the what's-new page, and a
  what's-new page due at browser start waits for the first window instead of
  being lost. Restoring a backup no longer brings back a closed update summary.
- More than three free games at once: the rest are announced on the next check
  instead of being skipped.
- The review filter and the most helpful review work again. Steam now draws its
  review section with React, and the old review cards are gone. Both now use a
  sample of 100 reviews (the same data that section loads) and show their
  results next to it, without changing Steam's own list. Price per hour uses
  the same sample.
- The extension's internal page events no longer carry any settings.
- The undercut tool no longer takes your own listing or buy order for the lowest
  listing.
- A bundle is compared with separate prices only when every game has a price in
  the same currency. Deals in different currencies are no longer compared.
- A request that never ends is dropped after 20 seconds, so it can't hold up the
  others.
- The hold button is there as soon as the trade page opens.
- An item without a market price is "unknown" and gets no amount. In trade
  offers it counts as "no price", and values are multiplied by the quantity.
- Fees follow the wallet on the page (lowest price, price step, fee rates).
  Without them no net amount is shown.
- A web page that arrives where data was expected (a sign-in page, for example)
  is no longer remembered as an answer.
- Filtering and sorting a large inventory no longer searches the whole list for
  every tile.
- Contrast, underlined links, and names for the chart, the sort menu and the
  report text for screen readers.

## [1.6.1] — Solvaris and support links

- "More from Solvaris" link in the popup and on the options page, and Ko-fi,
  Buy Me a Coffee and Patreon links at the bottom of the options page. Plain
  links: no new permissions, nothing is loaded until you click.
- README: link to the Solvaris website; fixed the Buy Me a Coffee and Patreon
  addresses.
- README and store listings say that the extension is built with the help of AI
  and reviewed by the developer.

## [1.6.0] — No more silent failures, Market Beta tools, smarter alerts

A feature release built from the roadmap. Trade Guard is still deferred (it
needs real trade offers to tune). Everything below was checked in a real
browser except the parts that need a Steam account that may sell, a Steam
Web API key or a trade partner (see `docs/PLAN-1.6.0.md`).

### Added
- **"Steam changed this page" notes.** A tool that can't find its place on a
  page (store panel, wishlist panel, market item tools, inventory toolbar)
  now says so in a small dismissible note instead of doing nothing.
- **Report a problem** (Options → Help & report, and a link in the popup): a
  diagnostic text — version, Chrome and system, language, settings that differ
  from the defaults, whether keys are set (never the keys), and which tools
  couldn't find their place on which kind of page. Shown in full, copied only
  when you click; nothing is sent anywhere.
- **Market Beta item page, full tools**: Undercut and the buy-order helper
  now work there, and instant sell no longer needs an order-book id. They read
  Steam's own `market/orderbook` call (by item name); instant sell refuses if
  that book is in a different currency than your wallet.
- **Mass-list can keep N copies** of every item (a "Keep of each" field in the
  inventory toolbar; stacks are listed in part).
- **Near-low alerts** (opt-in, Options → Notifications): also alert when a
  wishlisted game is within X% of Steam's historical low. **Mute alerts** per
  game from the wishlist panel (deal, near-low and price-target alerts).
- **Price held / last drop** under the price chart ("Same price for 40 days.
  Last drop: …").
- **Regions for regional prices** are now a setting (two-letter codes, up to
  15).
- **Full achievements list** on game pages, with global unlock percentages.
- **How many friends "owned by friends" checks** (5–100, default 30), with
  progress while it runs.
- **Private notes per inventory item**; the inventory **value history is now
  per game** (it used to mix every game of a profile).
- Options to **hide the floating SE badge** and the **floating tool panels**.
- `scripts/signed-in-check.js`: a signed-in regression run in a real browser
  (you sign in; it only reads; the temp profile is deleted). Smoke test and a
  fixture for the order-book endpoint. Unit tests 73 → 88.

### Changed
- **Clearer messages** when IsThereAnyDeal, ProtonDB or the exchange-rate
  service doesn't answer (it used to look like "no data").
- **Accessibility**: the SE badge is a real button; the "what's new" and
  welcome windows are dialogs (labelled, focused, Esc closes); visible
  keyboard focus; status text is announced; muted text now has about 5:1
  contrast, and buttons are a darker blue so the white label is readable
  (about 4.4:1 at the lightest point, was 2:1).
- Friends' owned-games answers are cached as app ids only. Each was tens of KB
  and `chrome.storage.local` is 10 MB, which up to 100 friends would exceed.
- Small pure helpers (inventory hash, tile id, partner id, store links, keep-N,
  order-book summary) moved out of page scripts into tested code.

## [1.5.0] — Wishlist dashboard, Market Pro, price charts

The biggest release so far: a round of real bug fixes (some had been there
since 1.0), the wishlist rebuilt for Steam's new wishlist page, and a set of
new tools. How it was planned: `docs/PLAN-1.5.0.md`.

### Fixed
- **Mass-list and "list selected" could sell at the wrong price.** Prices were
  looked up in USD but listed in your wallet currency, the buyer price was
  sent where Steam expects the after-fee amount you receive (listing ~15% above
  what was shown), and every item was assumed to be in context 2, so Steam
  items (cards, backgrounds, gems) couldn't be listed at all. Listing now uses
  your wallet currency, shows "buyer pays / you receive" per item, uses each
  item's real context, and refuses to list if the wallet currency can't be read.
- **Wishlist-deal and price-alert notifications never fired.** The background
  poll read ITAD responses one level too deep. They now share tested parsers
  (`src/lib/itad.js`) with the store pages, and each check makes one batched
  prices call. Clicking a notification opens the game's store page.
- **The historical low was never shown.** `storelow/v2` returns `lows[]`, but
  the code read `low`.
- **The store-page price chart never rendered.** It read a field the overview
  endpoint doesn't have; it now uses ITAD's `history/v2` log (Steam, last year).
- **Owned sub ids were treated as owned app ids**, so owning a package could
  mark an unrelated game with the same number as owned.
- **`parsePrice`** misread prices with a thousands separator and no decimals
  (`$1,234`, `¥ 1,980`, `₩ 12,000`, `12.000₫`) and treated "Free Weekend
  $19.99" as free.
- **DRM detection** flagged "EA App" on any page containing the word
  "original"; it now only reads the DRM notice and requirement sections.
- **Market net-after-fee** used a flat 15%; it now mirrors Steam's fee rounding
  (about 13% of the buyer price).
- **Trade-offer values** for Steam items were always 0 (wrong context).
- **Prices were compared across currencies** — e.g. an Israeli store price
  against a US historical low. The price country now follows the one Steam
  reports on the page; Options → Country is an optional override.
- **"Price drop since your last visit" compared prices across currencies.**
  Visiting a game in another store currency showed e.g. "-73% (110.95 →
  29.99)" for shekels → dollars. The remembered prices now carry their
  currency, and a currency change starts the history over.
- **Achievement stats showed internal names** ("AchClearErebus") instead of the
  achievement's name. They now come from `IPlayerService/GetGameAchievements`,
  which has the display names in the page's language (no key needed).
- **Wishlist-deal and price-alert notifications didn't say which game** they
  were about; they now start with the game's name ("Hades II · Steam: $14.99").
- The notes box on store pages was wider than the panel.
- **The quick-sell box could stay attached to the previous item.** Steam
  reuses the inventory's item-detail panes, so buttons added for one item were
  still there after selecting another. They're now rebuilt per item, and the
  confirm click checks the selected item is still the one priced.
- **Switching games in the inventory kept the previous game's items** for
  duplicates, sorting and tile prices.
- **Tile prices queued the whole inventory** behind the market's one request
  per 2.5 s, so a quick sell could wait minutes. Only the visible page is
  priced now.
- **Mass-list didn't say a stack is listed whole** (at the per-item price);
  the preview now shows "N× … each".
- **Received trade offers showed the partner's items as unmarketable** (value
  0, false "value mismatch"); item details now come from the item elements.
- **The hold-to-confirm trade button stayed disabled** if Steam's own dialog
  was cancelled.
- **Any `#` change on a store page added every panel row a second time.**
- **The "what's new" window was almost never shown**: the first Steam page
  after an update cleared it unless that page was the store front page.
- **"Historical low and price-history chart" off still showed the chart**, and
  "Lowest current price" off still showed the historical low.
- **A failed ITAD call made the wishlist alert forget what it had announced**,
  so every current deal was announced again on the next run.
- The library page polled forever when it found no games; it stops after 10 s.
- The right-click menu items are translated.

Found in a signed-in test run on live Steam:
- **The market price-history chart never drew.** Steam returns the series as
  `prices`, not `price_history`; parsing is now in `SE.marketMath.historyPoints`
  (tested).
- **Steam's new inventory item pane** (React) has none of the old markup and
  its tile images no longer carry item names, so "View on Market", quick sell,
  tile prices, sorting, grouping, duplicate marking and the name filter all
  found nothing. Tiles are matched to items by asset id now, the pane by its
  visible `#iteminfo0/1` and `<h1>`, the game by the `#730` hash. The item list
  also skips the empty grid placeholders Steam keeps in `m_rgAssets` (an
  inventory of 1 item reported 36).
- **Steam's "Market Beta" item page** (React) has no classic markup and no
  order-book id. The tools that only need the URL (price chart, 24 h summary,
  copy name, SteamDB) now appear in a floating panel there; instant sell says
  the order book can't be read instead of "no buy orders".
- **Market prices were in USD on pages without wallet info** (Market Beta);
  every classic community page now records the wallet currency.
- **"You receive ≈" appeared twice** on each market search row.
- **Library on Steam's new games page**: the old toolbar found no games. It
  now shows the game count and the value estimate (with currency) in a small
  floating bar; Steam's page has its own sort and filter.
- Charts in Hebrew had their edge labels cut off (RTL flipped the anchoring).
- **Hebrew (and other RTL) UI**: the store-page panel, toolbars and floating
  bars read left to right inside Steam's page, scrambling mixed text ("DLC
  owned: 0 / 1" came out as "1 / 0"). With an RTL UI language they're now
  right to left (`.se-ui-rtl`), spacing uses logical margins, "go on" arrows
  point the right way (`SE.arrow`), and the discount in a Hebrew wishlist
  alert stays "-40%" instead of "40%-".

### Changed
- **The "what's new" window** shows on the first Steam page after an update
  (not only the store front page), never on checkout, sign-in, account or
  trade pages. It lists the 1.5.0 features, points to the right settings
  section (Prices & keys), and is right-to-left in Hebrew.
- **Keyboard shortcuts** moved off Chrome's own: `Alt+Shift+S` (panel),
  `Alt+Shift+W` (wishlist), `Alt+Shift+D` (IsThereAnyDeal). `Ctrl+Shift+W`
  closes the window and `Ctrl+Shift+I` opens DevTools. Chrome applies
  suggested shortcuts only on a new install, so people updating keep
  whatever they had; the window points them to chrome://extensions/shortcuts.
- **Background cache lost most writes** when requests ran in parallel. Each
  entry now has its own storage key, pruned by an alarm.
- Alarms are recreated on browser startup, not only on install.

### Security and permissions
- **No more injected page scripts.** Reading Steam's own page data (wallet,
  inventory, trade items) and selling went through inline `<script>` tags
  built from strings, which only worked because Steam's CSP allows inline
  code. A fixed set of named operations in `src/content/page-bridge.js`
  (a `"world": "MAIN"` content script, hence Chrome 111+) replaces them;
  nothing is evaluated.
- **No HTML from data.** `SE.el` no longer has an `innerHTML` option or
  string `on…` handlers, so text from Steam or the APIs (game names, reviews,
  item names) can only ever be text.
- **Steam cookies go only to Steam.** The background sends your session
  cookies only to `steampowered.com` / `steamcommunity.com` over https,
  decided by the parsed host name, not by a substring of the URL.
- **Fewer permissions.** Host access to `steamstatic.com`,
  `isthereanydeal.com` (the website, not the API), `steamdb.info` and
  `howlongtobeat.com` is gone (those are plain links), and so are the
  `web_accessible_resources`.
- **Gentler on Steam.** Market, store-details and ITAD requests are paced
  per endpoint, a "too many requests" answer pauses that lane for a minute,
  and identical requests in flight share one fetch.

### Wishlist, rebuilt
Steam's wishlist became a React app in late 2024 and none of 1.4.x's wishlist
features found anything on it. The wishlist now gets a panel above Steam's list,
built from Steam's own wishlist and store APIs (works on anyone's public
wishlist, signed in or not):
- One table: price, discount, Steam's historical low and how far above it you
  are, review score, Steam Deck status, your alert price, date added.
- Summary: total cost now vs at full price, how many are on sale, at their
  historical low, or at your alert price.
- Search, sort (your order, price, discount, closest to historical low,
  reviews, recently added, release date, name), filters (on sale, at low, at
  my target, max price), CSV/JSON export and copy of what's shown.
- Alert prices set here, on a store page, or anywhere else are the same list,
  and the background check now covers the whole wishlist (up to 500 games)
  instead of the first 50.
- Wishlist-deal notifications no longer repeat the same sale every hour; a deal
  is announced once, and again only if it gets deeper.

### New
- **Price history chart** on store pages: Steam's price over three years
  (ITAD history), hover for date/price/store, 3M / 1Y / All ranges, a line at
  the lowest price. Without an ITAD key it charts the prices you've seen on
  your own visits. The market price history and inventory value history use
  the same chart.
- **Regional prices in your currency**: every region converted to one
  currency, cheapest first, with each region's difference from your price.
- **Market Pro**: Quick sell (one cent under the cheapest listing) and
  Instant sell (at the highest buy order) for the selected inventory item,
  each with a buyer-pays / you-receive preview and a confirm click; on the
  market home, check your listings (LOWEST / UNDERCUT by X), select the
  undercut ones and remove a selection.
- **Notification center**: every alert is kept in the toolbar popup with an
  unread badge; clicking one opens the game; quiet hours keep alerts in the
  popup without a system notification.
- **New Options page**: search, side navigation, sections, saves as you go,
  presets (Minimal / Deal hunter / Trader / Everything), full backup and
  restore of everything you've made, masked API keys, fully translated.
- **Steam Deck status** on store pages, and **your achievement progress**
  for games you own (with your Steam Web API key).
- **Custom CSS** from Options now actually applies (it never did).

### Fixed (found while building the above)
- Amounts formatted in a Hebrew/Arabic/Persian browser carried invisible
  direction marks that scrambled the text around them.
- The live review filter re-ran every 300 ms forever.
- Options listed settings nothing used (cache TTL, currency hint); removed.

### Added
- `.github/workflows/ci.yml` and `scripts/check-manifest.js`: every PR runs the
  unit tests, checks manifest file references and i18n keys, and verifies the
  locale files match `scripts/gen-locales.js`.

## [1.4.1] — Store-readiness: trimmed permissions

### Changed
- Removed the unused `scripting` permission and the `tabs` permission from
  `manifest.json`. Nothing called `chrome.scripting`, and `tabs.query` / `create`
  / `sendMessage` don't need `tabs`; the active tab's URL is still readable on
  Steam pages through the existing host permissions.
- Rewrote the Chrome Web Store listing text (`store-assets/description.md`) to
  cover everything through 1.4.0, and added translated listings for Hebrew,
  German, Portuguese (Brazil) and Russian in `store-assets/listing/`.
- Fixed the toolbar popup showing every default-on toggle as unchecked on a
  fresh install (it read stored settings without merging in the defaults).
- Replaced the placeholder store screenshots with real captures and redrew the
  promo tiles, whose text was cropped.

## [1.4.0] — ITAD now requires a key, i18n everywhere, batched lookups

### ⚠ Action needed if you're updating
**IsThereAnyDeal's v2 API now requires a free API key on every endpoint this
extension uses** (`/games/lookup/v1`, `/games/prices/v3`, `/games/storelow/v2`,
`/games/overview/v2` — verified live, all return `403 Missing api key`
anonymously). This wasn't a deliberate choice on ITAD's part we knew about —
it's a change on their end that silently broke every price feature in this
extension (lowest price, historical low, price-history chart, search/wishlist
price tags, deal notifications) for every user, on every version back to
v1.0.0. **Get a free key at [isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/)
(registers the extension as an "app," not you personally) and paste it into
Options → the new "IsThereAnyDeal API key" section.** Every price feature now
shows a clear "add a free key" message with a link straight to Options instead
of just quietly doing nothing.

### Fixed
- **`SE.parsePrice` mis-parsed any four-figure-plus price** — `"$1,234.56"`
  came out as `1.234`. The regex only ever captured one thousands/decimal
  separator group; a price with both got truncated before the dot/comma
  disambiguation logic even ran. Present since v1.0.0. Caught by the new unit
  tests (see below), not by any user report — a good argument for the tests
  existing at all.

### Added
- **`scripts/unit-test.js`** — zero-dependency pure-logic tests for
  `parsePrice`, `fmtPercent`, `formatMoney`, `sparklineSvg`, `profileKeyFromPath`,
  and a standing regression test for the `SE.el(tag, null, …)` crash fixed in
  1.2.0. Runs instantly, no network. Complements `smoke-test.js`, which checks
  live endpoints but can't catch a pure logic bug like the one above.
- **Full i18n across every content-script panel** — previously only the
  popup/options UI was translated; the actual on-page panels (store, search,
  wishlist, market, inventory, trade offer, profile, library, badges) were
  hardcoded English despite `_locales` existing since v1.1.0. ~180 strings
  now route through `SE.t()`. Scope note: persistent UI chrome (button labels,
  panel headers, field labels) is fully translated; some longer transient
  status/result strings (e.g. inventory tool output like "Sampled 12/25…")
  remain English-only in this pass.
- **Russian and German locales**, plus **Portuguese (Brazil)** — alongside
  existing English/Hebrew. Generated from a single source table via the new
  `scripts/gen-locales.js` (also not part of the extension) so all 5 locale
  files stay in lockstep instead of hand-editing 5 near-identical JSON files.
- **Batched search/wishlist price lookups**: `SE.priceSummaryBatch()` resolves
  every visible row's ITAD id in parallel (each cached 24h, so repeat visits
  are still cheap) then makes **one** prices call and **one** storelow call
  covering all of them, instead of a pair of calls per row. A 40-result search
  page went from ~80 ITAD requests to 2.
- **Market item price-history chart**: full historical price graph for a
  market listing via Steam's own `market/pricehistory` endpoint. Like the
  buy-order helper, this needs a logged-in session to return data (verified:
  anonymous requests get `400` with an empty body) — shown as a clear message
  rather than a blank chart when not signed in.
- `itadApiKey` setting (Options → new highlighted section at the top), with
  the background service worker centrally attaching it to every ITAD request
  (`withItadKey` in `service-worker.js`) so no content script had to change
  how it calls `SE.api.itad*`.

## [1.3.0] — Closing out the roadmap

Follow-up to the feature audit after 1.2.0: everything from the original
comparison-vs-Augmented-Steam/SIH roadmap that was marked "not built" or
"partial" is now built, with two documented exceptions (below) where I could
not verify a real free API exists and chose not to guess one.

- **Free-for-a-limited-time promo tracker**: new background alarm reads Steam's
  own `featuredcategories` feed (verified live) and notifies on 100%-off items.
- **Review-bomb heuristic**: reads Steam's own `appreviewhistogram` endpoint
  (verified live) and flags a large negative-review spike in the last 3 days
  vs. the longer-run monthly baseline, on store pages.
- **Store-page price alerts**: "Alert me at" field now also on the game page
  itself (previously wishlist-only), sharing storage with the wishlist targets;
  a new background alarm checks both and notifies on a hit.
- **Most-helpful review snippet** shown inline in the store-page panel.
- **Owned-by-friends** (opt-in): shows how many of your friends own the game,
  using your own Steam Web API key (Options page) — never a baked-in key.
  Resolves vanity URLs, samples up to 30 friends.
- **Library value estimate** on the `/games/` page (current storefront prices,
  explicitly labeled as such — Steam doesn't expose what you actually paid),
  shown on the profile page alongside game count/hours.
- **Badge completion tracker**: new `/badges/` page script summarizing XP,
  badges with progress, and which are closest to leveling up (per page shown —
  the badges list is paginated by Steam, and the summary says so).
- **Media shortcuts** (screenshots/videos/artwork/workshop) on profile pages.
- **CS2/TF2/Dota rarity-quality breakdown** report in the inventory toolbar.
- **~20 new granular per-feature settings** so each 1.2.0/1.3.0 addition can be
  toggled independently instead of only at the enableMarketTools/etc. level.
- **First-run onboarding tour** (fresh installs only; updates still get the
  changelog modal).
- **Smarter trade-offer polling**: the value cache already prevented redundant
  price lookups, but the whole DOM/table was still rebuilt every 2s regardless
  — now skipped entirely when the offer's contents haven't changed.
- **`chrome.storage.sync` quota errors surfaced** in the options page instead
  of failing silently (all settings live under one ~8KB-limited key).
- **New: `scripts/smoke-test.js`** — a standalone, dependency-free Node script
  that hits the live Steam endpoints/pages this codebase depends on and checks
  the assumed markup/response shapes are still there. Not part of the
  extension; run manually before releases.

**Investigated and deliberately not built** (verified via live requests, not
assumption): a full ITAD price-history endpoint (its docs 404'd) and a
key-free SteamRep/backpack.tf reputation-check API (both the docs page and the
long-standing `/api/beta4/reputation/` URL 404'd). Shipping a guessed
endpoint here would repeat the CSFloat mistake from 1.2.0 — the existing
profile-link shortcuts to SteamRep/backpack.tf are what's shipped instead.

## [1.2.0] — SIH/Augmented Steam depth pass

- **Fixed a codebase-wide crash bug**: `SE.el(tag, null, ...children)` — used
  extensively throughout the extension, including in this release's own new
  trade item table — threw a `TypeError` because JS default parameters only
  apply to `undefined`, not `null`. Root-caused and fixed once in `SE.el`.
- **Trade offers**: full item-by-item value breakdown table for both sides (not
  just totals), and a **local trade history** per partner (value-gap trend across
  offers you've composed with them in this browser — not a reputation service).
- **Inventory**: manual multi-select ("Select items to sell" → click tiles →
  editable per-item price → confirm) alongside the existing auto-median dry run;
  **sort tiles by estimated value**; **group tiles by item type**; **inventory
  value-over-time** sparkline built from your own "Estimate value" clicks;
  CS2 inspect links now use the exact per-asset inspect URL (via CSFloat's
  inspect-link intake) instead of a generic name search.
- **Market**: **buy-order helper** — reads Valve's own order-book endpoint
  (`itemordershistogram`) to suggest a queue-leading buy-order price and show
  the current spread.
- **Store pages**: **live review filtering** (min playtime hours, min word count,
  recommended/not) that re-filters already-rendered review cards instantly,
  alongside the existing reload-based quick filters; **bundle savings check** —
  compares a bundle's discounted price against its contents' standalone prices;
  **display-currency conversion** — an optional second currency shown next to
  ITAD price lines, independent of the Steam storefront's own currency.
- Shared `SE.sparklineSvg()` helper (dedupes the price-history and inventory
  value-history charts) and `SE.profileKeyFromPath()` (lets library.js and
  profile.js key shared local data to the same profile).
- `tradeoffer.js` had been missed by the previous hardening pass and was still
  using a one-shot `{ once: true }` listener; it now re-initializes on SPA
  navigation like every other content script.

## [1.1.1] — Hardening

- **Per-feature error isolation** (`SE.safe`): a broken selector in one feature no
  longer kills the rest of a content script.
- **SPA-aware re-initialization** (`SE.onReady` + `SE.once`): Steam navigates
  client-side on many routes; `se-ready` now re-fires on URL change while one-time
  side effects (intervals, observers, listeners) are guarded against stacking.
- **Safer mass-list**: the inventory "mass-list at median" tool is now a two-phase
  dry-run → explicit-confirm flow. Nothing is listed for sale until you confirm a
  rendered preview.
- **Trade hold-to-confirm escape**: a "use normal button" link guarantees you are
  never locked out of Steam's native confirm button.
- **Community tags** now read from the DOM Steam already renders instead of scraping
  an HTML endpoint (robust, no extra network call).
- **i18n for popup & options UI** (English + Hebrew, with RTL layout).
- Null-safe `SE.ctx` access across scripts.

## [1.1.0] — Feature expansion

- Inline SVG price-history sparkline on store pages.
- Library page (`/games/`): sort by playtime, "never played first", A→Z, unplayed
  filter, total-hours readout.
- Per-row wishlist price targets with "AT TARGET" highlighting.
- Trade-offer SteamRep / Backpack.tf / SteamID.uk badges and 2-second
  hold-to-confirm button.
- Inventory: mass-list at median, booster-pack creator link, CS2 sticker helper.
- Forum/discussion "quote selected text" popup.
- Keyboard shortcuts: `Ctrl+Shift+S` (toggle panel), `Ctrl+Shift+W` (wishlist),
  `Ctrl+Shift+I` (ITAD lookup).
- Changelog modal on install/update.
- i18n scaffolding (`_locales/en`, `_locales/he`).

## [1.0.0] — Initial release

- Store pages: lowest current price + historical low (ITAD), regional pricing,
  ProtonDB, HowLongToBeat, players online, achievement stats, owned-DLC highlight,
  trading-card links, review breakdown, external links (SteamDB/SteamCharts/Barter).
- Search/specials/sale: owned/wishlist/ignored highlighting + hide, historical-low
  badge, "hide forever" blocklist.
- Wishlist: CSV/JSON/text export, ITAD batch open, deal notifications.
- Market: net-after-fee, undercut calculator, currency converter.
- Inventory: value estimate, duplicate finder, JSON export.
- Trade offers: per-side value estimate + mismatch warning.
- Profile shortcuts, context-menu lookups, options page, popup, notes & blocklist.
