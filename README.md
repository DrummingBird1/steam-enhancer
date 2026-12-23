<p align="center"><img src="extension/icons/icon128.png" width="96" height="96" alt="Steam Enhancer"></p>

<h1 align="center">Steam Enhancer</h1>

<p align="center"><b>Clear prices on Steam: history, wishlist, market fees and trade offers.</b></p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/mkfmboecncielcihnejfamajbgjbjnhb"><img src="https://img.shields.io/badge/Add_to_browser-Chrome_Web_Store-66C0F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome Web Store"></a>
  <a href="https://drummingbird1.github.io/steam-enhancer/"><img src="https://img.shields.io/badge/Website-steam--enhancer-1B2838?style=for-the-badge" alt="Website"></a>
</p>

<p align="center">
  <a href="https://github.com/DrummingBird1/steam-enhancer/releases"><img src="https://img.shields.io/github/v/release/DrummingBird1/steam-enhancer?include_prereleases" alt="Release"></a>
  <img src="https://img.shields.io/badge/manifest-v3-blue" alt="Manifest V3">
  <img src="https://img.shields.io/badge/languages-5-orange" alt="5 languages">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

<p align="center"><b>English</b> · <a href="docs/readme/README.he.md">עברית</a> · <a href="docs/readme/README.ru.md">Русский</a> · <a href="docs/readme/README.de.md">Deutsch</a> · <a href="docs/readme/README.pt-BR.md">Português (Brasil)</a></p>

<p align="center"><img src="docs/images/demo.webp" width="800" alt="The price chart on a game page"></p>

<p align="center">
  <img src="store-assets/localized/en/screenshot-1-store-page.png" width="49%" alt="The whole price story on the game page">
  <img src="store-assets/localized/en/screenshot-2-wishlist.png" width="49%" alt="The wishlist in one table">
</p>
<p align="center">
  <img src="store-assets/localized/en/screenshot-3-sell-desk.png" width="49%" alt="The sell desk: what you will receive">
  <img src="store-assets/localized/en/screenshot-4-trade-offer.png" width="49%" alt="A trade offer: what changed">
</p>

**Steam Enhancer** is a browser extension for Chrome, Edge and Firefox that makes prices on Steam clear: price history, regional prices, a wishlist table, what you would receive after the market fee, and what changed in a trade offer. It shows and calculates; it never lists an item for sale or accepts a trade. Original code, no build step, no telemetry.

> Unofficial. Not affiliated with Valve, Augmented Steam, or Steam Inventory Helper.
>
> Steam Enhancer is built with the help of AI and reviewed by the developer.

## What it does

- 📈 **The whole price story on the game page:** three years of prices on one chart, the lowest price now and ever, and regional prices in your own currency.
- 📋 **Your wishlist as one table:** price, discount, how far above the lowest price, reviews, Steam Deck status, and what got cheaper since your last visit.
- 💰 **What you would really receive** after the market fee, before you sell.
- 🛡 **What changed in a trade offer** since you looked, with the value of both sides and a hold-to-unlock on the confirm button.
- 🧮 **Inventory value** that says how many items were really priced.
- 🔔 **Price alerts, if you turn them on**, with quiet hours and one place that lists them.
- 🔒 **No telemetry and no account.** Settings, notes and histories stay in your browser.
- 🌐 **English, Hebrew, Russian, German and Portuguese (Brazil).**

> **Price features need a free IsThereAnyDeal API key** (lowest price, historical low, full price history, search/wishlist price tags, deal alerts). IsThereAnyDeal requires one for every app using their API. Register a free app at [isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) and paste its key into **Options → Prices & keys**. Without it, those features show a short notice with a link to Options.

<details>
<summary><b>Every feature, page by page</b></summary>

### Store pages (`/app/`, `/sub/`, `/bundle/`)
- 💸 **Lowest current price** across stores and **Steam's historical low** (via IsThereAnyDeal), with an optional second **display currency**
- 📈 **Interactive price-history chart** — Steam's price over three years, hover for date and price, 3M / 1Y / All ranges, a line at the lowest price. Without an ITAD key it charts the prices you've seen on your own visits
- 🌍 **Regional prices in your currency** — a dozen regions converted to one currency, cheapest first, each compared to your own price
- 🔔 **Price alerts** (opt-in, need the ITAD key) — set a target right on the game page (shared with the wishlist) and get notified when it's hit
- 🎯 **Near-low alerts** (opt-in) when a wishlisted game is within X% of its historical low, per-game **mute**, and how long the current price has held and when it last dropped
- 🎒 **Bundle check** — buying separately vs. the bundle price
- 🎮 **Steam Deck status** (Verified / Playable / Unsupported) and 🐧 **ProtonDB rating**
- 🏆 **Achievement stats** (count, easiest, rarest) and **your own progress** for games you own (with your Steam Web API key)
- 📜 A **full achievements list** with global unlock percentages
- 👥 **Players online now**, 👫 **friends who own it** (opt-in, your own Steam Web API key)
- 📊 Review breakdown, **most-helpful review**, **possible review-bomb flag**, and a **review filter** (playtime, length, recommended or not) over a sample of 100 reviews, listed beside Steam's own — all of these work whatever language your Steam is in
- 🧩 Owned-DLC highlighting, owned items in packages, DRM / Early Access / Coming Soon badges, community tags
- 🃏 Trading-card links, ⏱ HowLongToBeat, 🔗 SteamDB, SteamCharts, Barter.vg, SteamSpy, SteamGifts, SteamTrades
- ⏱ **Price per hour**: from your own hours when you own the game (your Steam Web API key), otherwise from the reviewers' median playtime; it says which
- ⚖️ **Recent and all-time reviews side by side**, with the difference
- 📝 Private per-game notes

### Search, specials, sales
- 🟩 Highlight **owned**, **wishlisted** and **ignored** games
- 🙈 Hide owned / ignored games, or hide any single game for good
- 🏷 **Historical-low tag** on each result, in the same currency as the price next to it

### Wishlist
A panel above Steam's own wishlist, built from Steam's wishlist and store data — works on anyone's public wishlist:
- 📋 One table: price, discount, historical low and how far above it you are, reviews, Steam Deck status, your alert price, date added
- 🧮 Summary: total now vs. full price, how many are on sale, at their historical low, or at your alert price
- 🔎 Search, 10 sort orders (including lowest price seen, with an IsThereAnyDeal key, and price per hour), filters (on sale, at historical low, at my target, max price, minimum discount)
- 📉 **Cheaper since your last visit**: the games whose price dropped since you last opened the wishlist in this browser
- 📤 Export what's shown to **CSV / JSON**, or copy it as a list
- 🔔 Background check of the **whole wishlist** (up to 500 games) — each deal is announced once, and several at once come as **one notification that lists them**

### Steam Community Market
- 💰 **What you would receive** after Steam's fee, by the fee rules of the wallet on the page. Without them no net amount is shown
- 📋 **My listings check**: each of your listings marked LOWEST or UNDERCUT by how much. Remove one at a time, after a question with its name and price
- ✂️ Undercut calculator, 💹 order book helper, 📈 price-history chart, also on Steam's new **Market Beta** item page
- 💱 Currency converter
- 📒 **Market ledger**: the rows of your own market history that you open are summed per item and per month, with fees from your wallet's rules and a CSV export. Every row gets its year from the order of the rows; month names are read in English, German, Russian, Portuguese and Hebrew. Kept only in this browser; nothing is requested for it

### Inventory
- 🧮 **Sell desk**: choose items, set quantity and price, and see what the buyer pays, the fee and what is left for you. It only calculates: you sell in Steam's own window. An item without a market price is "unknown", never a made-up amount
- 💎 Inventory value that says how many items were really priced, with a chart over time · 👯 duplicates and spares · 🗂 sort by value, group by type, rarity breakdown
- 📝 Private per-item notes (kept in your browser)
- 🃏 Card-set progress, booster-pack creator, CS2 sticker market links and exact-item inspect links

### Trade offers
- 📊 **Item-by-item values** for both sides, times the quantity; items without a price are counted separately
- 🔍 **What changed since you looked**, including an item replaced by another copy with the same name
- 🕓 How many earlier offers with the same partner you looked at in this browser
- ⏳ Both sides **side by side**: items, known value and **trade hold days**, as the trade page reports them
- 🛡 Hold-to-unlock on Steam's confirm button (a change in the offer locks it again), SteamRep / Backpack.tf / SteamID.uk shortcuts

### Profiles, library (`/games/`) and badges (`/badges/`)
- Shortcuts to SteamDB calculator, SteamLadder, Backpack.tf, SteamRep; media shortcuts
- Sort by playtime, unplayed filter, **library value estimate**; all games and playtime with your own Steam Web API key; badge / XP summary
- 📚 **Library insights** (your own Steam Web API key): a **backlog board** (never played, under an hour, played this year, finished, set aside) you can sort and mark, kept in this browser; most played, what to play next, CSV export

### Everywhere
- 🔔 **Notification center** — every alert kept in the toolbar popup with an unread badge; click one to open the game; **quiet hours**
- 🩺 **Report a problem**: a copy-only diagnostic (nothing is sent), and a note when a tool can't find its place after Steam changes a page
- ♿ Keyboard focus, labelled dialogs, live status text and better contrast
- ⚙️ **Settings page** with search, presets (Minimal / Deal hunter / Trader / Everything), saves as you go, **backup & restore** (API keys are left out unless you ask), custom CSS
- 🆕 After each update a **what's-new page** opens, and the toolbar popup shows a short summary until you close it
- 🗜 **Compact mode** for smaller panels and toolbars
- 🖱 Right-click lookups, floating **SE** badge, keyboard shortcuts (`Alt+Shift+S/W/D`)
- 🌐 Prices follow the country Steam shows you (or your own choice); English, Hebrew (RTL), Russian, German, Portuguese (Brazil)

</details>

The [changelog](CHANGELOG.md) lists what is new, and the [roadmap](docs/ROADMAP.md) what is planned.

## Install

### From the Chrome Web Store
[Steam Enhancer on the Chrome Web Store](https://chromewebstore.google.com/detail/mkfmboecncielcihnejfamajbgjbjnhb). The store may still offer an older version than this repository.

### Load unpacked (developer mode)
1. Clone or download this repo.
2. Visit `chrome://extensions/`.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `extension` folder in the repo.
5. Open any Steam store or community page — you'll see the **SE** badge bottom-right.

## Privacy

Steam Enhancer **does not collect, transmit, or sell any personal data**. Settings live in the browser's own storage and never go to us: switches in `storage.sync` (synced through your browser profile), and API keys, custom CSS, notes, targets and histories in `storage.local`, in this browser only (a key that a 1.x version had synced keeps its synced copy until you clear it or a later version removes it). Network requests are made directly from your browser to:

- Steam (storefront, community, market, and the public wishlist / store-item Web APIs) — only when you're on a Steam page, or for the background checks you turn on
- IsThereAnyDeal — only to look up prices for the games you're viewing (or have alerts on), using **your own free API key** (Options → Prices & keys); never baked into the extension
- ProtonDB — only on store pages, only for the visible app
- `open.er-api.com` — only for the currency converter / display-currency conversion
- `api.steampowered.com` friends / owned-games / your-achievements lookups — **only if you supply your own Steam Web API key** in Options; never sent anywhere but Steam's own API, never baked into the extension

No analytics. Background alarms (all off by default, all toggleable in Options): an hourly wishlist / price-alert check and a two-hourly free-promo check — read-only lookups against Steam and ITAD, nothing sent about you beyond the app IDs being checked.

The extension contains no request that lists an item for sale. The one change it can make on the market is removing one of your own listings, after you press Remove and confirm its name and price.

Full privacy policy: [`store-assets/privacy-policy.md`](store-assets/privacy-policy.md).

## Development

See the Code tour in [`AGENTS.md`](AGENTS.md) for a code-tour written for both humans and AI assistants. It describes 1.6.1; [`docs/PLAN-2.0.0.md`](docs/PLAN-2.0.0.md) lists what changed in the code since.

```
extension/            Everything that ships (load this folder unpacked)
  manifest.json
  _locales/           Generated UI text, one folder per language
  icons/
  src/
    background/       MV3 service worker (network proxy + cache + alarms)
    content/          Per-page content scripts
    lib/              Shared utilities (DOM, storage, API clients)
    popup/            Toolbar popup
    options/          Settings page
    styles/           Injected CSS (all .se-* prefixed)
scripts/
  check-manifest.js   Manifest file references and i18n keys
  gen-locales.js      Regenerates all extension/_locales/*/messages.json from one source table
  package.js          Builds the Chrome, Firefox and Edge packages into dist/<browser>/
  store-shots.js      Makes the store images from the extension itself, with invented games and items
tests/
  unit-test.js        Pure-logic tests (prices, fees, API parsers, wishlist, chart…) — no network, instant
  smoke-test.js       Live regression check against real Steam/ITAD endpoints (see AGENTS.md)
  signed-in-check.js  Signed-in regression run in a real browser: you sign in, it only reads (see the file header)
  e2e/                Tests of the loaded extension in real browsers against a local stand-in for Steam
  fixtures/           Recorded API answers and stored data of older versions
store-assets/         Store pictures, descriptions, listing texts, privacy policy
docs/                 Contributing, security, roadmap, release plans; translated READMEs in docs/readme/
```

No build step — edit a file and click "reload" in `chrome://extensions/`. Run `node tests/smoke-test.js` to sanity-check the live endpoints/selectors this extension depends on, and `node tests/unit-test.js` for the pure-logic tests. CI runs the unit tests and checks on every pull request.

**Languages:** the extension UI is available in English, Hebrew (RTL), Russian, German, and Portuguese (Brazil) — Chrome picks one automatically based on your browser's language. To add or fix a translation, edit the table in `scripts/gen-locales.js` and re-run it; don't hand-edit the `extension/_locales/*/messages.json` files directly, since they're generated and will be overwritten.

## Contributing

Issues and PRs welcome — see [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) for the full guide (dev loop, code conventions, how to handle undocumented Steam endpoints). Short version:
- Don't import code from other Steam extensions (license cleanliness matters).
- Keep all DOM injections under the `se-` class prefix.
- Route all `fetch` through the background service worker.
- No build step, no ES modules in content scripts — see [`AGENTS.md`](AGENTS.md) for why.

[Open an issue](https://github.com/DrummingBird1/steam-enhancer/issues) · [See past releases](https://github.com/DrummingBird1/steam-enhancer/releases)

## License

MIT — see [`LICENSE`](LICENSE).

## Acknowledgements

Inspired by the excellent work of the [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam) and [Steam Inventory Helper](https://chromewebstore.google.com/) communities. This is an independent reimplementation, not a fork.

Trademarks: "Steam" is a trademark of Valve Corporation. This project is not affiliated with or endorsed by Valve.

<!-- solvaris-links:start -->

---

<p align="center">
  <b>Made by Solvaris</b><br>
  <a href="https://solvaris-website.pages.dev/projects/steam-enhancer/">Project page</a> · <a href="https://solvaris-website.pages.dev/">More apps, games and extensions</a>
</p>

<p align="center">
  <a href="https://www.youtube.com/@solvaris-studio"><img src="https://img.shields.io/badge/YouTube-FF0000?logo=youtube&amp;logoColor=white" alt="YouTube"></a>
  <a href="https://www.instagram.com/sol.varis/"><img src="https://img.shields.io/badge/Instagram-E4405F?logo=instagram&amp;logoColor=white" alt="Instagram"></a>
  <a href="https://www.tiktok.com/@solvaris1"><img src="https://img.shields.io/badge/TikTok-000000?logo=tiktok&amp;logoColor=white" alt="TikTok"></a>
</p>

<p align="center">
  This project is free. If it helps you, you can support its development:
</p>

<p align="center">
  <a href="https://ko-fi.com/solvaris1"><img src="https://img.shields.io/badge/Ko--fi-FF5E5B?logo=kofi&amp;logoColor=white" alt="Ko-fi"></a>
  <a href="https://buymeacoffee.com/solvaris"><img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&amp;logoColor=black" alt="Buy Me a Coffee"></a>
  <a href="https://www.patreon.com/c/Solvaris"><img src="https://img.shields.io/badge/Patreon-FF424D?logo=patreon&amp;logoColor=white" alt="Patreon"></a>
</p>

<!-- solvaris-links:end -->
