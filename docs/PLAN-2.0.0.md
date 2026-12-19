# Steam Enhancer 2.0.0 "Clear Deal": what it is and what was checked

2.0.0 shows and calculates. It contains no request that lists an item for sale; `scripts/check-manifest.js` fails if one appears in `src/`.

## Done

| Part | How it was checked |
|---|---|
| Quick, instant and mass selling removed; sell desk that only calculates | Unit tests; browser tests that fail on any listing request |
| A missing price is "unknown" everywhere | Unit and browser tests |
| Trade offers: quantity, items without a price, replaced copies, the button locks again | Browser tests with invented offers |
| Hold button: mouse, Space, Enter, opens only on release | Browser tests |
| My listings: one removal per press, after a question | Browser tests |
| One request queue, lasting pauses after "too many requests" | Unit tests with a fake clock; browser tests |
| Targets with a currency, API keys only in this browser and out of backups | Unit tests; browser tests |
| Update from 1.4.1, 1.5.0 and 1.6.1 keeps settings, keys, notes and targets | Chromium (all three), Edge and Firefox (1.6.1) |
| Library with your own key | Browser test with invented answers |
| Accessibility: axe finds no serious problem in our panels; keyboard | Chromium and Edge |
| Hebrew right to left, German and Portuguese, at 100% and 200% zoom: nothing sticks out (`scripts/e2e/layout.js`) | Chromium |
| What's-new tab on every update, popup summary that can be closed, links to the Solvaris page, Ko-fi, Buy Me a Coffee and Patreon in the popup, settings and what's-new page | Update test from 1.4.1, 1.5.0 and 1.6.1 (Chromium) and 1.6.1 (Firefox); browser tests |
| Wishlist: cheaper since the last visit, minimum discount | Unit tests; browser test |
| Market ledger from your own history rows, fees from the wallet, CSV | Unit tests; browser test with invented rows |
| Library insights with your own key | Unit tests; browser test with invented answers |
| Trade hold days from the page | Browser test |
| Compact mode | Browser test |
| Price per hour: your own hours (owned, your key) or the reviewers' median from one page of Steam's reviews, and which | Unit tests; browser tests with invented answers; seen live signed out on three public store pages |
| Review filter and most helpful review rebuilt on the same sample of 100 reviews (Steam's review section is React now; the old card markup is gone) | Unit tests; browser test with invented reviews; seen live signed out on three public store pages |
| Recent and all-time reviews side by side | Browser test with an invented store page |
| Wishlist: sort by lowest price seen and by price per hour; one digest notification for several deals | Unit tests (digest text, sorts); browser test (sorts). The notification itself was not shown in a browser test |
| Backlog board: buckets, sort, marks kept in this browser | Unit tests; browser test |
| Keyboard shortcuts in Settings, translated command names | Browser test |
| Ledger year from the order of the rows; month names in 5 languages | Unit tests; browser test with invented rows |
| Trade offers: both sides side by side with hold days | Browser test |

The browser tests run against a local stand-in for Steam with invented games and items. Public Steam addresses were also asked for real with `scripts/smoke-test.js`.

## Not checked

- Anything in a signed-in Steam account: real inventories, trade offers, listings, wallets. See [TESTING-2.0.0.md](TESTING-2.0.0.md).
- Real IsThereAnyDeal and Steam Web API keys.
- On market list rows the net amount uses the wallet's default publisher fee. The sell desk uses the item's own.
- Firefox for Android (not declared as supported).
- The German, Russian and Portuguese texts have not been read by a native speaker. They are machine translations, and so are the Hebrew texts added in the second round (what's new, ledger, library insights).
- The market ledger reads Steam's history rows as they look today (`.market_listing_gainorloss`, `.market_listing_price`, `.market_listing_listed_date`); this markup was not seen signed in for this release. Steam leaves the year out; the year comes from the order of the rows on the page (newest first: each time the date goes up again by more than a month, a year has passed; a smaller jump is taken as rows a little out of order). So a page with a gap of more than a year between two rows is dated a year late below the gap, and a gap of eleven months or more where the date goes up by a month or less is not seen as a year. Steam's history rows have two date cells (acted on, listed on); the first one is read, and which one that is was not seen signed in. Month names are read in English, German, Russian, Portuguese and Hebrew; the Russian, Portuguese and Hebrew short forms come from what those languages usually write, not from Steam's pages. A month once read is never rewritten. Also not seen signed in: that history row ids stay the same between visits, and that a sold row shows what the buyer paid.
- Ledger fees use the wallet's default publisher fee, like the market rows.
- Price per hour from reviews uses one page (100) of Steam's reviews, most helpful first. That is a sample, not all players, and it leans to people who played long enough to write a review. The page says how many reviewers it is from. It uses `ajaxappreviews`, the JSON the store page's own review section loads; the older `appreviews?json=1` redirected anonymous requests to the store front, and the review cards are now rendered by Steam's React code without the old `.review_box` markup, so neither is used.
- The digest notification: shown only by code review and the unit test of its text, not in a running browser.
- The new texts of the third round (price per hour, reviews side by side, backlog board, shortcuts, digest) are machine translations in all four languages other than English.

## Speed

Measured in Chromium on the test pages, which are lighter than Steam's own.

| What | Goal | Measured |
|---|---|---|
| Script time on a game page | 50 ms | 3 to 22 ms |
| Sell desk with 100 items | 300 ms | about 100 ms |
| Filter an inventory of 5,000 items | 150 ms | about 65 ms the first time, then 26 ms |
| Extra memory for it | 40 MB | 2 MB |
| Market requests before you press anything | 0 | 0 |
| Package | 300 KB | 192 KB |

## Left out

- Any selling from the extension, also behind a switch.
- Warnings about trade partners (new account, look-alike names): needs real offers to tune. Trade hold days are shown as the page reports them.
- A watch list of market items with price alerts, and history of accepted trade offers: considered for the second round, left for later. Price per hour was added in the third round.

## Code notes

The code tour (then `CLAUDE.md`, now the Code tour in `AGENTS.md`) was written for 1.6.1. What is different since then:

| File | What it does |
|---|---|
| `src/content/sell-desk.js`, `src/lib/sell-calc.js` | The sell desk and its sums. Nothing that lists an item |
| `src/lib/wallet-rules.js` | Fee rates, lowest price and price step of the wallet on the page. Unknown rules mean no net amount |
| `src/lib/trade-summary.js` | Values and changes in a trade offer |
| `src/lib/targets.js` | Price targets with a currency |
| `src/lib/migrate.js` | Moves data of older versions once, on update |
| `scripts/e2e/` | Tests of the loaded extension against a local stand-in for Steam: `run.js` (Chromium, or Edge with `SE_CHANNEL=msedge`), `firefox.js`, `upgrade.js`. They need playwright-core in a folder of your choice (`SE_PLAYWRIGHT`) and don't run in CI |
| `scripts/store-shots.js` | Makes the store images |

- `market/sellitem` is gone. `market/removelisting` stays: one listing per press, after a question.
- API keys (`itadApiKey`, `steamWebApiKey`) are in `LOCAL_KEYS` of `src/lib/storage.js`.
- Requests to the market, `appdetails`, IsThereAnyDeal and `GetOwnedGames` each have a paced queue (`src/background/scheduler.js`). Other requests are not paced.
