# Store submission package

Texts and images for the Chrome Web Store, Firefox Add-ons (AMO) and Microsoft Edge Add-ons.

## Images

Made by `scripts/store-shots.js` from the extension itself, running against a local stand-in for Steam. The games, items, prices and trade partner are invented, and every screenshot says so. No account, name or balance is in them.

Language-neutral, in this folder:

| File | Size | For |
|---|---|---|
| `store-icon-128x128.png` | 128×128 | Chrome store icon (96×96 artwork with 16 px of space) |
| `edge-logo-300x300.png` | 300×300 | Edge logo |

One full set per language in `localized/<lang>/`: English (`en`, the default listing), Hebrew (`he`), German (`de`), Russian (`ru`) and Portuguese (`pt_BR`), with prices in $, ₪, €, $ and R$:

| File | Size | For |
|---|---|---|
| `promo-small-440x280.png` | 440×280 | Small promo tile (Chrome, Edge) |
| `promo-marquee-1400x560.png` | 1400×560 | Large promo tile (Chrome, Edge), optional |
| `screenshot-1-store-page.png` | 1280×800 | Price chart and regional prices |
| `screenshot-2-wishlist.png` | 1280×800 | Wishlist table |
| `screenshot-3-sell-desk.png` | 1280×800 | Sell desk, with an item that has no price |
| `screenshot-4-trade-offer.png` | 1280×800 | Trade offer with a replaced copy |
| `screenshot-5-options.png` | 1280×800 | Keys and settings |

Every language in `_locales/` has a full set; the store listing in a language uses that language's pictures. In Chrome's dashboard pick the language first and then upload that folder. The tile and marquee texts in languages other than English are machine translations.

Make them again after a change in the interface:

```
SE_PLAYWRIGHT=<folder with playwright-core> node scripts/store-shots.js
```

Pictures of older versions are kept outside git, in `archive/<version>/` in the project root. Do not upload them: they show features that are gone.

## Texts

| Language | File |
|---|---|
| English (default), with permissions, data disclosure and reviewer notes | `description.md` |
| Hebrew | `listing/he.md` |
| German | `listing/de.md` |
| Russian | `listing/ru.md` |
| Portuguese (Brazil) | `listing/pt_BR.md` |

The German, Russian and Portuguese texts should be read by a native speaker.

Privacy policy address: `https://raw.githubusercontent.com/DrummingBird1/steam-enhancer/main/store-assets/privacy-policy.md`

## Packages

```
node scripts/package.js           # Chrome, Firefox and Edge, from the current commit
node scripts/package.js vX.Y.Z    # from a release tag
```

They are written to `../dist/` (not in git) with their SHA-256. Older ones move to `../archive/<version>/` in the project root (not in git), so `dist/` holds only the latest. Check that the version is higher than the one in the store before uploading.
