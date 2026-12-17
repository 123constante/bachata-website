Screen check fixes C: ticket and home screens

Brief-version: 2
Branch: claude/screen-check-fix-c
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
Cases, in scripts/screen-check.tickets.cases.mjs (same export shape as scripts/screen-check.cases.mjs; how-to docs/screen-check.md): Ticket-option-3, Ticket-option-3-big, Ticket-option-3-close, No-tickets, Several-tickets, Night-over, Refunded, Ticket-loading, Ticket-slow, Ticket-offline, Ticket-signed-out, Home-error, Locked.
The owner picked "Small QR" = Ticket-option-3; options 1 and 2 are not built and get no case.
Night-over and Refunded show "No upcoming tickets" instead of the mockup card: the owner has not decided yet. Do NOT change that; record it as an exception with that reason.
Locked tabs: compare on /app/tickets only.
Then fix the app until: node scripts/screen-check.mjs scripts/screen-check.tickets.cases.mjs --spec <dir with the spec json> exits 0.

## Rules
- An exception needs a written reason and is only for browser defaults, fake-data text or an owner-pending choice. Never use one to hide something a person can see.
- A case you cannot stage or make match: leave it failing, say exactly why in the PR body. Never weaken the comparer.
- No prod reads or writes (all network stubbed). No DB change. No new dependency.
- Only the files below. If a fix needs another file, list it in the PR body and stop on that item.
- Push after each batch of cases (early pushes carry [skip preview]).

## Files
1. scripts/screen-check.tickets.cases.mjs
2. src/modules/dancer-app/screens/tickets/tickets.css
3. src/modules/dancer-app/screens/tickets/TicketsScreen.tsx
4. src/modules/dancer-app/shell/DancerAppShell.tsx
5. src/modules/dancer-app/screens/home/homeErrorPoster.css

## Checks
tsc, npm run test:unit for touched areas (tests first for a behaviour fix), npm run lint, knip. PR body: paste the final screen-check output and "Verified on real data".
