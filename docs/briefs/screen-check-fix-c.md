Screen check fixes c, round 5: tabs on the Home load-error screen, two case fixes

Brief-version: 5
Fix-of: #3467
Branch: claude/screen-check-fix-c
Size: 5 files, ~90 lines
Model: sonnet (small shell change with tests)
Design: approved screens, spec docs/design/signup-poster/spec/Home-error.json on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). One owner change on top of it (2026-12-17): the Home load-error screen keeps the bottom tabs.
Inventory first: write INVENTORY.md (local, not committed) listing each item below and the Home-error screen with the switch on and off; report coverage in the PR body.

## Why
Review of #3467 blocked it: the poster Home load-error screen has no header and no tabs, only "Try again". The installed app has no Back button, so a dancer cannot reach the ticket QR. The owner chose: add the bottom tabs. Switch dancerSignupPoster is off; flag-off screens must not change.

Continue the open PR's branch (git merge origin/main first). Read docs/handover/screen-check-fix-c.md on the branch.

## What main lacks
- changes: Home load-error screen on the PR branch hides the tabs -- grep: homeError

## What to build
1. DancerAppShell.tsx: on the poster Home load-error the normal bottom tabs show (the same nav a Home screen shows), header stays hidden. Do not keep the 16px bottom padding override for this case. "Try again" must stay fully visible above the tabs at 390x844 without scrolling (homeErrorPoster.css if needed).
2. Unit tests first: Home error with the switch on renders the tabs and no header; with the switch off it is unchanged. Put them in the shell tests.
3. TicketsScreen.poster.test.tsx: the door-view test also asserts focus moves to Close when the door view opens; fix the test name that claims a flag-off check it does not run (add the check or rename).
4. scripts/screen-check.tickets.cases.mjs: cases Ticket-option-3-big and -close wait for "Entry", change both to "Show this at the door". Add an exception for div.qr "Your QR code" (mockup placeholder, fake-data text). For Home-error add exceptions only for differences caused by the tabs, reason "Owner 2026-12-17: tabs stay on the load-error screen".

## Rules
- Never weaken the comparer. No prod reads or writes. No DB change. No new dependency. Only the files below; if another file is needed, name it in the PR body and stop on that item.
- Push after each item (early pushes carry [skip preview]).

## Files
1. src/modules/dancer-app/shell/DancerAppShell.tsx
2. src/modules/dancer-app/screens/home/homeErrorPoster.css
3. src/modules/dancer-app/shell/__tests__/posterTicketsRoute.test.tsx
4. src/modules/dancer-app/screens/tickets/__tests__/TicketsScreen.poster.test.tsx
5. scripts/screen-check.tickets.cases.mjs

## Checks
npm run typecheck, npm run test:unit for touched areas. Screen-check (docs/screen-check.md) for Home-error, Ticket-option-3-big, Ticket-option-3-close; final output in docs/handover/screen-check-fix-c.md with "Verified on real data" and "Phone QA".
