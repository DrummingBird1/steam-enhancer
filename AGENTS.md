# AGENTS.md

Guide for any coding agent or contributor (Claude Code, Codex, Cursor, a human) working in this repo.
The first part is operational: how to run things, what is allowed, how work is handed over. The **Code tour** at the end (layout, conventions, external-API table, pitfalls) is what to read before changing code. `CLAUDE.md` only imports this file.

<!-- BEGIN core-rules v2 (generated from the shared core-rules.md; do not edit by hand) -->

## Core rules (apply to every agent)

- Read this file first. If `HANDOFF.local.md` or `NOTES.local.md` exist next to it, read them too (local only, not in git).
- Never push, force-push or create remotes unless the owner explicitly asks. Work on a branch named `agent/<tool>-<topic>`; merge to `main` only through a pull request.
- Never commit or print secrets (`.env`, keys, tokens). Keep personal paths, emails and private repo names out of tracked files.
- Package managers: JavaScript uses the one the repo's lockfile shows (`npm` for `package-lock.json`, otherwise `pnpm`), Python uses `uv`. Do not switch without being asked.
- Dev servers listen on `127.0.0.1` only, unless the owner asks otherwise.
- Do not delete or overwrite user data. Move it to an archive folder or ask first, and do a dry run before bulk changes.
- Make the smallest change that solves the task. Run this project's own check and test commands (see Run and Test in this file) and say what you ran and what you could not verify.
- If you have no access to the repository (a chat-only agent), return a unified diff or complete files, and list what the owner should verify.

<!-- END core-rules -->

## Run and test

No build step, no dependencies for the checks (Node 18+).

```bash
node tests/unit-test.js            # pure logic in extension/src/lib, instant, no network
node scripts/check-manifest.js     # manifest file refs + every i18n key used in extension/src/ exists
node scripts/check-descriptions.js # store-assets/descriptions: one per locale, all links, no Markdown; listing/*.md copies match (--write updates them)
node scripts/gen-locales.js        # regenerate extension/_locales/*/messages.json (then `git diff extension/_locales/` must be what you intended)
node tests/smoke-test.js           # live, read-only requests to public Steam endpoints (network)
node tests/site-test.js            # website: builds site/ to a temp folder, checks pages, links, sources, nothing external
node scripts/build-site.js         # website into .artifacts/site-dist/ (GitHub Pages deploys it from main)
node scripts/package.js            # builds dist/{chrome,edge,firefox}/steam-enhancer-<browser>-vX.Y.Z.zip + SHA256SUMS in each (git-ignored)
```

CI (`.github/workflows/ci.yml`) runs the first four and the site test on every PR; `.github/workflows/pages.yml` builds and publishes the website from `main`. All must pass before merge.

Browser tests of the loaded extension against a local stand-in for Steam (no real Steam, no account). They need playwright-core: point `SE_PLAYWRIGHT` at a folder that has it.

```bash
SE_PLAYWRIGHT=<folder> node tests/e2e/run.js            # Chromium (SE_CHANNEL=msedge for Edge)
SE_PLAYWRIGHT=<folder> node tests/e2e/layout.js         # RTL and other languages at 100%/200% zoom: nothing sticks out
SE_PLAYWRIGHT=<folder> node tests/e2e/upgrade.js v1.6.0 # update from an older tag with its stored data
node tests/e2e/firefox.js <firefox executable> <unpacked Firefox package>
```
Load the extension: `chrome://extensions` → Developer mode → Load unpacked → the `extension/` folder.
Signed-in checks (`tests/signed-in-check.js`) need playwright-core and a human who signs in; agents never handle Steam credentials.

## Rules that are easy to break

- **No build step, no ES modules in content scripts.** Files attach to `window.SteamEnhancer` (`SE`).
- **Network only through the service worker** (`SE.bg`). Page globals only through `SE.pageCall` + a named op in `src/content/page-bridge.js`.
- **i18n:** never hardcode UI text. Add keys to the table in `scripts/gen-locales.js`, run it, commit the generated `_locales/`. Never hand-edit `_locales/*/messages.json`.
- **Settings defaults live only in `src/lib/storage.js`.** Options UI comes from `SECTIONS` in `src/options/options.js` (+ an `opt_<key>` label).
- **Never insert into Steam's React trees** (wishlist, new inventory pane, library, Market Beta). Float or sit beside; report with `SE.health.miss(...)`.
- **Money:** wallet currency via `SE.walletCurrency()`; refuse to list when unknown; `sellitem` takes the after-fee amount (`SE.marketFees`).
- **Big API answers are reduced in the service worker before caching** (`chrome.storage.local` is 10 MB).
- **Don't widen `host_permissions`**, don't ship API keys, don't copy code or assets from Augmented Steam / Steam Inventory Helper, keep the "unofficial" disclaimer in docs.
- If you add a pure helper to `extension/src/lib/`, add a case to `tests/unit-test.js`. If you add an endpoint, add a row to the external-API table in the Code tour below and a check to `tests/smoke-test.js` when it can be verified anonymously.

## This repo is public

Everything tracked is world-readable. Never commit local paths (`C:\Users\…`), emails, tokens/keys, personal notes or session transcripts. Private context goes in `*.local.md` files (git-ignored; `HANDOFF.local.md` is the convention). Check `git diff --cached --stat` before every commit.

## Git and release workflow

- Work on a branch (`feat/…`, `fix/…`, `docs/…`, `release/X.Y.Z`); `main` changes only through a PR.
- Don't push, merge, tag, publish a GitHub release or delete branches unless the maintainer asked for exactly that.
- Commit messages: short imperative subject, body says *why*. One concern per PR; update `CHANGELOG.md` under `[Unreleased]`.
- Release (maintainer-driven): bump `version` in `extension/manifest.json` only → CHANGELOG section → `node scripts/package.js` → merge PR → tag `vX.Y.Z` → GitHub release with the ZIP → Chrome Web Store upload (human step). Store texts live in `store-assets/` (`listing/{en,he,de,ru,pt_BR}.md`, `descriptions/`).
- Root: only `README.md`, `LICENSE`, `CHANGELOG.md` and the agent files. The extension is in `extension/`, build and check scripts in `scripts/`, the website source in `site/` (pictures come from `store-assets/` at build time, never copied in), tests in `tests/` (unit, smoke, signed-in, e2e, fixtures), every other document in `docs/` (translated READMEs in `docs/readme/`). Local working files go in `.artifacts/` (git-ignored).
- Layout: every store asset (screenshots and promo images per language, logos, icon sources, descriptions, listing texts, privacy policy) lives in `store-assets/`; `extension/icons/` is part of the extension, not a store asset. `dist/` holds only the packages that get uploaded, one folder per browser (`dist/chrome/`, `dist/edge/`, `dist/firefox/`), each with its package and its `SHA256SUMS`, nothing else. Older packages and replaced assets move to `archive/<version>/` in the project root (git-ignored): never deleted, never overwritten.

## Where things stand

- [`docs/ROADMAP.md`](docs/ROADMAP.md): shipped / next / ideas / deliberately set aside (read "set aside" before proposing a feature).
- [`docs/`](docs): every other document (CONTRIBUTING, SECURITY, ROADMAP, per-release `PLAN-*.md` and `TESTING-*.md`); translated READMEs in `docs/readme/`.
- [`CHANGELOG.md`](CHANGELOG.md): what each version contains.
- Known limits and what has *not* been verified signed in are listed in the release PR description and in the plan's status table.

## Handing work to the next agent

Before ending a session that leaves work half done, leave the repo in a state a stranger can pick up:

1. Commit (or clearly list) what is uncommitted; never leave the checks red without saying so.
2. Update the status table in the current `docs/PLAN-*.md` (done / not done / unverified).
3. Write the open items and the exact next command in the PR description or in `HANDOFF.local.md` (local only).
4. Say what you verified live vs. only by tests. "Not verified signed in" is a valid and useful statement.

## Code tour

What the code is and how it fits together (moved here from `CLAUDE.md`).

### What this project is

**Steam Enhancer** is a Manifest V3 Chrome extension that augments the Steam Store, Steam Community, and Steam Market. It rolls together features inspired by the well-known browser extensions Augmented Steam and Steam Inventory Helper — price history, regional pricing, wishlist tooling, market/inventory helpers, trade-offer summaries, and so on — into a single MV3 codebase with no build step.

It is **not** affiliated with Valve, Augmented Steam, or Steam Inventory Helper. All code here is original and licensed under MIT (see `LICENSE`).

### Repository layout

```
extension/                       Everything that ships; load this folder unpacked.
  manifest.json                  MV3 manifest. Host permissions: Steam store/community/Web API, ITAD API, ProtonDB, open.er-api.com.
  src/
    background/service-worker.js   Network proxy (per-entry cache, per-endpoint pacing), context menus, alarms.
    lib/                           Loaded into every content script bundle (NOT ES modules).
      utils.js                     DOM helpers, parsePrice, message bridge, page-context injection.
      storage.js                   chrome.storage.sync settings + chrome.storage.local cache/collections.
      currency.js                  Country/currency maps, Steam currency ids, SE.walletCurrency, SE.effectiveCountry.
      api.js                       Thin wrappers around ITAD / Steam storefront / ProtonDB calls.
      itad.js                      Pure parsers for ITAD responses. Shared with the service worker (attaches to globalThis).
      wishlist.js                  Pure wishlist model (API parsing, rows, sort/filter, CSV). Loaded only on wishlist pages.
      prices.js                    Composite "priceSummary(appid)" used by store pages.
      chart.js                     Interactive price chart (SE.priceChart); pure geometry in SE.chartModel.
      market.js                    Pure market helpers (quick/instant sell prices, listing status, parsing).
      alerts.js                    Pure alert history, quiet hours, near-low rule. Shared with the service worker and popup.
      health.js                    "Steam changed this page" notes (SE.health.miss) and the diagnostic report text; pure parts tested.
      steamdata.js                 Pure reducers for Steam Web API answers (owned games → app ids). Imported by the service worker.
    content/                       Page-specific content scripts.
      page-bridge.js               Runs in the page's MAIN world; named ops reading Steam globals (see SE.pageCall).
      common.js                    Loads dynamicstore (owned/wishlist/ignored), dispatches `se-ready`, onboarding/changelog modals.
      app.js                       Store /app/, /sub/, /bundle/ pages: decides which panels run.
      app/                         The store-page panels (core, prices, info, reviews, friends).
      search.js                    /search/, /specials/, /sale/ — row decoration + price tags.
      wishlist.js                  Wishlist panel: table built from Steam's wishlist + store APIs (the page itself is React).
      market.js                    Steam Community market — net-fee, undercut, buy-order helper.
      inventory.js                 Community inventory tools (uses g_ActiveInventory via page injection).
      profile.js                   User-profile shortcuts, library/badge summaries, media links.
      library.js                   /games/ page — sort/filter, library value estimate.
      badges.js                    /badges/ page — per-page badge/XP summary.
      tradeoffer.js                Trade-offer summary panel, item table, local trade history.
      discussions.js                Forum "quote selected text" popup.
    popup/                         Toolbar popup (quick toggles + jump-to links).
    options/                       Full settings page.
    styles/injected.css            All injected DOM is scoped under `.se-*` class names.
  icons/                         16/32/48/128 PNGs (generated, not hand-drawn).
  _locales/                      Generated UI text (scripts/gen-locales.js).
store-assets/                    Chrome Web Store screenshots, promo images, listing text.
tests/smoke-test.js              Standalone Node script (no deps) that hits live, public Steam
                                  endpoints/pages and checks the selectors/endpoints this codebase
                                  depends on are still present. Not loaded by the extension. Run it
                                  with `node tests/smoke-test.js` before a release or when
                                  something seems broken after a Steam redesign.
tests/signed-in-check.js         Developer tool (needs playwright-core, not a dependency): launches a browser with the
                                  extension, YOU sign in, it reads the DOM of the signed-in pages and clicks only read-only
                                  buttons, prints PASS/FAIL/SKIP, deletes the temp profile. See its header.
tests/unit-test.js               Standalone Node script (no deps) testing the pure, non-DOM logic
                                  in extension/src/lib/ (parsePrice, market fees, API parsers, chart geometry, etc.) by loading
                                  it into a vm sandbox. No network, runs instantly. Run with
                                  `node tests/unit-test.js`.
scripts/gen-locales.js           Regenerates every extension/_locales/*/messages.json from one source table.
                                  Edit the table in this file, not the JSON files directly — they're
                                  generated output and get overwritten.
```

The tree shows the 1.6.1 files; files added in 2.0.0 are listed in `docs/PLAN-2.0.0.md`. Tests and fixtures are in `tests/`, other documents in `docs/`.

### Key conventions

- **No build step.** Files are loaded directly by Chrome. Don't add a bundler unless there's a strong reason.
- **No ES modules in content scripts.** Each file attaches to `window.SteamEnhancer` (aliased as `SE`). The background service worker is the only `"type": "module"` slot, but currently uses plain JS.
- **All network calls go through the background SW** via `SE.bg({ type: 'fetchJson', url, cacheKey, ttl })`. This centralizes caching and keeps CORS-sensitive endpoints working. Do not `fetch()` from a content script.
- **Page-context access** (Steam's `g_ActiveInventory`, `g_sessionID`, etc.) uses `SE.pageCall('op', args)`, which round-trips via `postMessage` to `extension/src/content/page-bridge.js` (a `"world": "MAIN"` content script). To read something new, add a named op there — nothing is eval'd or injected as inline `<script>`. Don't try to read those globals directly from the isolated world.
- **DOM decoration**: every injected node gets a class prefixed `se-` and most receive a `dataset.seDone = '1'` flag so MutationObservers don't re-decorate the same row.
- **Settings** live under `chrome.storage.sync` key `se_settings_v1` and are read once on `se-ready`, except the few too big for sync's 8KB item quota (`LOCAL_KEYS` in `storage.js`, currently `customCss`), which live in `chrome.storage.local` under `se_settings_local_v1`. Always go through `SE.storage`. Defaults live only in `extension/src/lib/storage.js`; the popup and options pages load that file too. The Options page is generated from `SECTIONS` in `options.js` — add a setting there and an `opt_<key>` label in `gen-locales.js`.
- **Cache** lives in the background only, one `chrome.storage.local` key per entry (`c:<cacheKey>`), pruned by the `se-cache-prune` alarm. TTL is per-entry in minutes. Identical in-flight requests share one fetch.
- **Money**: market prices are in the user's wallet currency (`SE.walletCurrency()`), and anything that lists items for sale must refuse when `known` is false. Use `SE.marketFees` for buyer-pays/seller-receives — `sellitem` takes the after-fee amount.
- **Price country** is `SE.ctx.country`: the Options override, else the country Steam reports on the page (`#application_config`), else `us`.
- **i18n**: content-script UI text goes through `SE.t('key')` (defined in `extension/src/lib/i18n.js`), never a hardcoded string. Add new keys to the table in `scripts/gen-locales.js` and re-run it — don't hand-edit `extension/_locales/*/messages.json`. Popup/options HTML uses `data-i18n="key"` attributes read by each page's own `localize()`.

### External APIs used

**IsThereAnyDeal (`api.isthereanydeal.com`) requires an API key on every endpoint as of v1.4.0** — verified live, all four endpoints below return `403 Missing api key` anonymously. The key is registered per-*application* at [isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) (free, identifies the extension, not a personal credential) but is still routed through a user-supplied Options field (`itadApiKey`) rather than baked in, since we can't register on a user's behalf. `service-worker.js`'s `withItadKey()` attaches it centrally to every `api.isthereanydeal.com` request — content scripts never handle the key directly, and get `{ needsItadKey: true }` back if none is configured.

Since 2.0.0 nothing lists an item for sale: quick sell, instant sell and mass-list are gone, and `scripts/check-manifest.js` fails if `market/sellitem` appears in `extension/src/`. The rows below that mention them describe 1.6.1.

| Service | Why | Auth |
|---|---|---|
| `api.isthereanydeal.com` v2 (lookup/prices/storelow/history) | Current lowest, Steam historical low, price-history chart | **User-supplied ITAD API key (Options → IsThereAnyDeal API key), required since v1.4.0** |
| `store.steampowered.com/api/appdetails` | Regional pricing | Cookie-based (we include credentials) |
| `api.steampowered.com` GetNumberOfCurrentPlayers / IPlayerService/GetGameAchievements | Player count, achievement names + rarity | None |
| `steamcommunity.com/market/priceoverview` | Market item value | Steam session cookie |
| `protondb.com` summary API | Linux compat rating | None |
| `api.steampowered.com` IWishlistService/GetWishlist | Wishlist panel: whose wishlist, priority, date added | None (public wishlists only) |
| `api.steampowered.com` IStoreBrowseService/GetItems | Wishlist panel: names, prices, discounts, reviews, Steam Deck category (100 apps per call) | None |
| `store.steampowered.com/dynamicstore/userdata/` | Owned / wishlist / ignored ids | Steam session cookie |
| `store.steampowered.com/api/featuredcategories` | Free-promo detection (100%-off specials) | None |
| `store.steampowered.com/appreviewhistogram/{appid}` | Review-bomb heuristic (recommendation counts over time) | None |
| `steamcommunity.com/market/orderbook?q=Load&qp=[appid,"market_hash_name"]` | Order book **by name** — the Market Beta page's own call (verified anonymously 2026-11; answers `data.data.{amtMaxBuyOrder,amtMinSellOrder,eCurrency,cBuyOrders,cSellOrders}`, reduced in the SW by `SE.marketMath.orderBookSummary`). First source for the buy-order helper, undercut on Beta and instant sell (which refuses if `eCurrency` isn't the wallet's) | Steam session cookie (currency follows the session) |
| `steamcommunity.com/market/itemordershistogram` | Fallback buy-order helper / instant sell (order-book depth) | Steam session cookie; `item_nameid` is scraped from a `Market_LoadOrderSpread(...)` inline script on the listing page — **verified anonymous requests don't render this script at all** (see `tests/smoke-test.js`), so it's untested against a real logged-in session |
| `api.steampowered.com` GetFriendList / GetOwnedGames / ResolveVanityURL / GetPlayerAchievements | Opt-in "owned by friends", your achievement progress | User-supplied Steam Web API key (Options page), never baked in |
| `steamcommunity.com/market/listings/{appid}/{name}` (page) | Order-book id for instant sell (`SE.api.itemNameId`, remembered per item) | Steam session cookie |
| `steamcommunity.com/market/sellitem`, `/market/removelisting/{id}` | Quick/instant sell, mass-list, my-listings removal — only via `page-bridge.js`, only after an explicit confirm click | Steam session (page context) |
| `steamcommunity.com/market/pricehistory` | Market item price-history chart | Steam session cookie — **verified anonymous requests get `400` with an empty body**; only works logged in (see `smoke-test.js`) |

If an endpoint breaks, the relevant feature should degrade to a search link rather than throw. HowLongToBeat's API blocks extensions (403), so it's a search link only and has no host permission.

One endpoint that was *not* wired up after trying to verify it — don't re-add without re-checking first: a key-free SteamRep/backpack.tf reputation API (both docs and the classic `/api/beta4/reputation/` URL 404'd). The existing profile-link-based SteamRep/backpack.tf shortcuts are what's shipped instead.

### Checking for breakage

Run `node tests/smoke-test.js` (no deps, Node 18+) before a release or whenever
a feature that used to work stops working. It hits the live, public endpoints
and pages this codebase depends on and checks the patterns are still there. A
`FAIL` means go fix that feature; a `WARN` means the check needs a logged-in
session to be meaningful and this anonymous script can't fully verify it —
follow the note printed with it.

Run `node tests/unit-test.js` for the pure-logic side (parsePrice,
marketFees, ITAD parsers against `tests/fixtures/`, currency helpers,
chart geometry, fmtPercent, formatMoney, profileKeyFromPath, and a standing
regression test for the `SE.el(tag, null, …)` crash from 1.2.0) — instant, no
network. This is what caught the `parsePrice` thousands-separator bug in
v1.4.0 that four minor versions of manual testing hadn't. If you touch
`utils.js`'s pure helpers, add a case here rather than only relying on the
live smoke test.

`node scripts/check-manifest.js` checks manifest file references and that every
i18n key used in `extension/src/` exists. CI (`.github/workflows/ci.yml`) runs both plus a
locale-drift check on every PR.

There's no browser-based test suite in CI (no build step, no CI browser), so
these two scripts, the e2e tests in `tests/e2e/`, plus `node tests/signed-in-check.js` run by hand (it drives a
real browser; you sign in yourself, it only reads) are the regression-detection
story. A command-line-loaded extension is disabled if reloaded from
`chrome://extensions` or `chrome.runtime.reload()`: restart the browser instead.

### Things to be careful about

- **Steam keeps rebuilding pages in React** (wishlist, inventory item pane, library, Market Beta item page). Never insert into a React tree: our panels go beside it or float (`.se-library-float`, `.se-market-float`, setting `showFloatingTools`). A tool that can't find its place must not go silent: call `SE.health.miss(feature, labelKey)` (only where a missing anchor really means "Steam changed it", e.g. not for private inventories). Hashed class names change; match on stable ids, text, `data-` attributes or the item data instead.
- **Reduce big answers in the service worker before caching** (`reduce` in `fetchJson`: `orderbook`, `ownedgames`): `chrome.storage.local` is 10 MB and one cache entry per request adds up.

- **`hideOwnedInSearch` / `hideIgnoredInSearch`** mutate `display: none` on Steam's lazy-loaded rows. If Steam restructures those classes, the filter silently does nothing — that's expected, not a bug to chase.
- **Trade offer / inventory features** rely on Steam's page-context globals. Anything reading from there must go through `SE.pageCall`. The community pages also re-render constantly; use `setInterval` polling sparingly, prefer MutationObserver scoped to a small subtree.
- **Wishlist deal / price-alert notifications** check up to 500 apps per hourly run (`MAX_POLLED_APPS` in the service worker): ITAD lookups are cached a day and prices are batched 200 per call. Each deal is announced once (again only if it deepens).
- **The wishlist page is a React app.** Never insert into its tree (`#StoreTemplate`); the panel goes beside it, and data comes from the APIs, not the DOM.
- **Don't ship API keys.** As of v1.4.0, ITAD v2 endpoints require a key (`itadApiKey` setting) and the opt-in friends-ownership feature requires a Steam Web API key (`steamWebApiKey`) — both are user-supplied via Options, never baked in. If you add another keyed endpoint, follow the same pattern.
- Markdown docs (`README.md`, `store-assets/listing/en.md`) reference the *unofficial* status — keep that disclaimer when editing.

### What not to do

- Don't reuse code or assets from Augmented Steam / Steam Inventory Helper. Their licenses differ and re-implementation is the whole point.
- Don't add a build step (webpack/vite/tsc) unless asked. The "edit, reload, test" loop is the win here.
- Don't widen `host_permissions`. Each entry is justified in the table above.
