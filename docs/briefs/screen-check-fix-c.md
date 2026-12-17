Screen check fixes c, round 4: small ticket card, door view, two red checks

Brief-version: 4
Fix-of: #3467
Branch: claude/screen-check-fix-c
Size: 4 files, ~130 lines
Model: sonnet (card markup, CSS, one test and one seam entry; the screen check and CI fail loudly)
Design: approved screens, spec docs/design/signup-poster/spec/<Case>.json and journey.html.md on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). Build from the spec, not from a description.

## Why
Owner: the built screens must match the approved mockup before sign-up is released. Round 2 matched No-tickets and stopped: four ticket cases differ in TicketCard.tsx, which was outside the brief. The check that proves it: node scripts/screen-check.mjs scripts/screen-check.tickets.cases.mjs --spec <dir with spec json> (how-to docs/screen-check.md). Switch dancerSignupPoster is off; flag-off screens must not change.

Continue the open PR's branch (git merge origin/main first; website#3471 also added entries to the isolation seam list, keep both). Read docs/handover/screen-check-fix-c.md on the branch.

## What main lacks
- changes: small ticket card and door view differ from the mockup -- grep: MiniTicket

## What to build
1. TicketCard.tsx / tickets.css: as the mockup, on the small card the title, the bare date text and the last line sit in ONE span (58px tall); no separate date span. Fixes Ticket-option-3, Ticket-option-3-close, Several-tickets.
2. Door view opened from the small card (poster look only): a light card ("Show this at the door", QR, red Close) as Ticket-option-3-big, not the dark full-screen dialog. The door view used with the switch off keeps today's look and behaviour; keep it a dialog that closes on Escape and returns focus.
3. CI red, unit shard 3/4: TicketsScreen.poster.test.tsx "the locked Home peek opens the existing sheet" fails because the peek now shows only on the after-payment URL (?o=). Mount the test that way and add one assertion that the peek is absent without it.
4. CI red, dancer-area-isolation: scripts/screen-check.tickets.cases.mjs is not a seam. Add exactly that one path to the seam list in scripts/check-dancer-area-isolation.mjs, the same way the other screen-check cases files are listed.

## Rules
- Exception only for browser defaults, fake-data text or an owner choice, with a written reason. Never weaken the comparer.
- A behaviour change gets a unit test first. No prod reads or writes. No DB change. No new dependency. Only the files below; if another file is needed, name it in the PR body and stop on that item.
- Push after each item (early pushes carry [skip preview]).

## Files
1. src/modules/dancer-app/screens/tickets/TicketCard.tsx
2. src/modules/dancer-app/screens/tickets/tickets.css
3. src/modules/dancer-app/screens/tickets/__tests__/TicketsScreen.poster.test.tsx
4. scripts/check-dancer-area-isolation.mjs

## Checks
npm run typecheck, npm run test:unit for touched areas, knip, node scripts/check-dancer-area-isolation.mjs. PR body: the final screen-check output for the five cases, "Verified on real data" and "Phone QA" (390x844 screen-check run). If you cannot edit the PR body, write it to docs/handover/screen-check-fix-c.md.
