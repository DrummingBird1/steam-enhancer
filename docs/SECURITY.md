# Security Policy

## Reporting a vulnerability

Please report security issues privately through GitHub: https://github.com/DrummingBird1/steam-enhancer/security/advisories/new

Do not open a public issue for a vulnerability. I will reply as soon as I can.

## Supported versions

Only the latest release and the current `main` branch receive security fixes.

## What the extension can and cannot do

- It has no server and no remote code. Requests go from your browser straight to Steam, IsThereAnyDeal, ProtonDB and open.er-api.com.
- API keys you paste are kept in `storage.local` of this browser, are not synced, and are left out of a backup unless you tick the box for it.
- It contains no request that lists an item for sale, and it never presses Steam's confirm buttons. `scripts/check-manifest.js` fails if a listing request appears in `src/`.
- Code that runs in the page's own context (`src/content/page-bridge.js`) accepts a fixed list of named operations and evaluates nothing.
