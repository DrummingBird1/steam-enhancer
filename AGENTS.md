# AGENTS.md

Guide for any coding agent or contributor (Claude Code, Codex, Cursor, a human) working in this repo.
The full code tour (layout, conventions, external-API table, pitfalls) is in **[`CLAUDE.md`](CLAUDE.md)** — read it before changing code. This file is the short operational part: how to run things, what is allowed, how work is handed over.

<!-- BEGIN core-rules v1 (generated from the shared core-rules.md; do not edit by hand) -->
## Core rules (apply to every agent)

- Read this file first. If `HANDOFF.local.md` exists next to it, read it too (local only, not in git).
- Never push, force-push or create remotes unless the owner explicitly asks. Work on a branch named `agent/<tool>-<topic>`; merge to `main` only through a pull request.
- Never commit or print secrets (`.env`, keys, tokens). Keep personal paths, emails and private repo names out of tracked files.
- Package managers: JavaScript uses `pnpm`, Python uses `uv`. Do not switch without being asked.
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
node scripts/check-descriptions.js # store-assets/descriptions: one per locale, all links, no Markdown
node scripts/gen-locales.js        # regenerate extension/_locales/*/messages.json (then `git diff extension/_locales/` must be what you intended)
node tests/smoke-test.js           # live, read-only requests to public Steam endpoints (network)
node scripts/package.js            # builds dist/{chrome,edge,firefox}/steam-enhancer-<browser>-vX.Y.Z.zip + SHA256SUMS in each (git-ignored)
```

CI (`.github/workflows/ci.yml`) runs the first four on every PR. All must pass before merge.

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
- If you add a pure helper to `src/lib/`, add a case to `tests/unit-test.js`. If you add an endpoint, add a row to the table in `CLAUDE.md` and a check to `tests/smoke-test.js` when it can be verified anonymously.

## This repo is public

Everything tracked is world-readable. Never commit local paths (`C:\Users\…`), emails, tokens/keys, personal notes or session transcripts. Private context goes in `*.local.md` files (git-ignored; `HANDOFF.local.md` is the convention). Check `git diff --cached --stat` before every commit.

## Git and release workflow

- Work on a branch (`feat/…`, `fix/…`, `docs/…`, `release/X.Y.Z`); `main` changes only through a PR.
- Don't push, merge, tag, publish a GitHub release or delete branches unless the maintainer asked for exactly that.
- Commit messages: short imperative subject, body says *why*. One concern per PR; update `CHANGELOG.md` under `[Unreleased]`.
- Release (maintainer-driven): bump `version` in `extension/manifest.json` only → CHANGELOG section → `node scripts/package.js` → merge PR → tag `vX.Y.Z` → GitHub release with the ZIP → Chrome Web Store upload (human step). Store texts live in `store-assets/` (EN + `listing/{he,de,ru,pt_BR}.md`).
- Root: only `README.md`, `LICENSE`, `CHANGELOG.md` and the agent files. The extension is in `extension/`, build and check scripts in `scripts/`, tests in `tests/` (unit, smoke, signed-in, e2e, fixtures), every other document in `docs/` (translated READMEs in `docs/readme/`). Local working files go in `.artifacts/` (git-ignored).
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
