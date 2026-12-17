Screen check slice 1: compare the built screen with the mockup spec

Brief-version: 2
Branch: claude/screen-check-s1
Size: 5 files, ~400 lines
Model: opus (new tool, later workers depend on it)
Design: no screen change. Input specs `docs/design/signup-poster/spec/<Case>.json` on branch brief/signup-poster (`git fetch origin brief/signup-poster`, `git show`; never `gh api`)

## Why
Workers build screens they never see, so reviews find layout differences one round at a time. Owner decision 2026-12-17: a worker must run an automatic screen check, and it must pass, before reporting done.

## Rules
No app behaviour change: nothing under src/ is edited. No prod reads or writes: all network stubbed with fake data. No new dependency (the repo already has Playwright).

Inventory first: before building, write INVENTORY.md listing the existing e2e sign-in and network stub helpers you will reuse and every spec case you cover (file:line cited, GAPs listed), end with a coverage count, put that count in the PR body, keep the file out of the PR.

## What main lacks
- extends: nothing compares a built screen with a mockup spec -- grep: screen-check

## What to build
1. `scripts/screen-check.mjs <cases-file> --spec <dir> [--case key] [--out dir]`: starts or uses the Vite dev server, opens each case at 390x844 in Playwright chromium, and compares with the spec json. Match elements by visible text (plus the main button and photo circle); compare x, y, width, height (2px tolerance), font size, weight, line height, text colour, background colour, margin. Text in the spec that is missing on screen, and extra buttons or lines on screen that the spec lacks, are differences.
2. Output: one line per difference (`case, element, property, spec value, built value`), a PNG per case, exit 0 = no difference, 1 = differs, 2 = cannot run (says why). A case that does not reach its screen is 2, never a pass.
3. A cases file for the poster sign-up path: how to reach each state (URL, flags on, stubbed responses, clicks, offline). Slice 1 cases: Offline, Photo-not-saved, Crop-photo, Photo-compulsory, Name, City. Adding a case must not need a change to the script.
4. Known-good exceptions live in the cases file with a written reason each, and are printed on every run.
5. Self-test (`--self-test`): a planted difference fails, a matching page passes, an unreachable case exits 2.
6. `docs/screen-check.md`: how a worker runs it and adds a case (under 30 lines).

Run it for real here on the six cases against branch `claude/signup-poster-walk-g` and paste the output in the PR body, differences included. Fix nothing in the app. If a browser cannot run in this environment, report exactly what failed and stop.

## Files
1. scripts/screen-check.mjs
2. scripts/lib/screenCheckCompare.mjs
3. scripts/screen-check.cases.mjs
4. scripts/screen-check.test (a unit test for the comparer, in the place the repo's unit runner picks up)
5. docs/screen-check.md

## Checks
Unit tests, `npm run lint` including the script conventions guard, knip. One early checkpoint push ([skip preview]) then the final push.
