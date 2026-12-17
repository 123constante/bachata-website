Screen check fixes B: email and code screens

Brief-version: 2
Branch: claude/screen-check-fix-b
Size: 5 files, ~400 lines
Model: sonnet (screen CSS and test cases; the screen check fails loudly)
Design: approved screens, spec docs/design/signup-poster/spec/<Case>.json and .../journey.html.md on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). Build from the spec, not from a description.

## Why
Built screens differ from the approved mockup. Sign-up release waits until scripts/screen-check.mjs passes. Switch dancerSignupPoster is off; keep every change behind it (flag-off screens must not change).

## Inventory first
Before building, write INVENTORY.md listing every state and element of your cases (spec file:line cited, current app file:line, GAPs listed), end with a coverage count, put that count in the PR body, keep the file out of the commit.

## What main lacks
- extends: main has no screen-check case for most of these states -- grep: screen-check

## What to build
Cases, in scripts/screen-check.auth.cases.mjs (same export shape as scripts/screen-check.cases.mjs; how-to docs/screen-check.md): Email-first, Code, Wrong-code, Code-expired, Too-many-sends, Sending, Invite-only, Bad-link, Signed-out.
scripts/screen-check.mjs is yours alone to edit, and only if a signed-out or auth state cannot be staged without it (keep its self-test passing).
Then fix the app until: node scripts/screen-check.mjs scripts/screen-check.auth.cases.mjs --spec <dir with the spec json> exits 0.

## Rules
- An exception needs a written reason and is only for browser defaults, fake-data text or an owner-pending choice. Never use one to hide something a person can see.
- A case you cannot stage or make match: leave it failing, say exactly why in the PR body. Never weaken the comparer.
- No prod reads or writes (all network stubbed). No DB change. No new dependency.
- Only the files below. If a fix needs another file, list it in the PR body and stop on that item.
- Push after each batch of cases (early pushes carry [skip preview]).

## Files
1. scripts/screen-check.auth.cases.mjs
2. src/pages/Auth.tsx
3. src/pages/authPoster.css
4. src/pages/AuthCallback.tsx
5. scripts/screen-check.mjs

## Checks
tsc, npm run test:unit for touched areas (tests first for a behaviour fix), npm run lint, knip. PR body: paste the final screen-check output and "Verified on real data".
