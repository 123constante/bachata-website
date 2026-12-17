Screen check fixes c, round 2: ticket screens, first five

Brief-version: 2
Fix-of: #3467
Branch: claude/screen-check-fix-c
Size: 3 files, ~300 lines
Model: sonnet (screen CSS and test cases; the screen check fails loudly)
Design: approved screens, spec docs/design/signup-poster/spec/<Case>.json and journey.html.md on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). Build from the spec, not from a description.

## Why
Owner: the built screens must match the approved mockup before sign-up is released, and "3 to 5 fix rounds is too many". Round 1 stopped partial. This round is a SMALL batch: finish every item listed, nothing else. The check that proves it: node scripts/screen-check.mjs <cases file> --spec <dir with spec json> (how-to docs/screen-check.md). Switch dancerSignupPoster is off; flag-off screens must not change.

Continue the open PR's branch (git merge origin/main first).

## What main lacks
- changes: ticket screens were never run against the spec -- grep: screen-check

## What to build
Round 1 wrote the cases but never ran them and fixed no app code. Run them, then fix the app until these five match: Ticket-option-3, Ticket-option-3-big, Ticket-option-3-close, No-tickets, Several-tickets. The other cases in the file stay as written; a later batch does them. Fix a case that cannot reach its screen. Use a cases filter or a temporary local copy of the file to run only these five; do not delete the others.

## Rules
- Exception only for browser defaults, fake-data text or an owner choice, with a written reason. Never weaken the comparer.
- A behaviour change gets a unit test first. No prod reads or writes. No DB change. No new dependency. Only the files below; if another file is needed, name it in the PR body and stop on that item.
- Push after each case fixed (early pushes carry [skip preview]).

## Files
1. scripts/screen-check.tickets.cases.mjs
2. src/modules/dancer-app/screens/tickets/tickets.css
3. src/modules/dancer-app/screens/tickets/TicketsScreen.tsx

## Checks
npm run typecheck, npm run test:unit for touched areas, knip. PR body: replace every TO FILL with the final screen-check output, "Verified on real data" and "Phone QA" (390x844 screen-check run).
