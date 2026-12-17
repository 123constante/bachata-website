Screen check: sign-in, ticket and Home cases all match or are reached

Brief-version: 1
Branch: claude/screen-check-auth-tickets
Size: 2 cases files plus auth, ticket and shell screens, ~300 lines
Model: opus (big job; earlier split workers stopped partial)
Design: approved screens, specs docs/design/signup-poster/spec/*.json on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). How to run: docs/screen-check.md.
Inventory first: write INVENTORY.md (local, not committed) listing each case and each difference; report coverage in the handover.

## Why
The owner wants every sign-up screen to match its mockup before release. Some cases still differ and some never reach their screen.

## What main lacks
- changes: Locked and Ticket-signed-out never reach their screen, other cases still differ -- grep: Ticket-signed-out

## What to build
1. Run every case in scripts/screen-check.auth.cases.mjs and scripts/screen-check.tickets.cases.mjs first and record the differences.
2. Make Locked and Ticket-signed-out reach their screen (fix the case steps; fix the app only if the state truly cannot happen).
3. Fix Bad-link and Signed-out, Ticket-loading (5 differences) and every other difference: change the app to match the spec (poster switch on only; switch-off screens must not change).
4. Home-error: the 3 `a.da-tap` extras. The owner decided 2026-12-17 that the tabs stay on this screen; cover exactly those with an exception carrying that reason.

## Rules
- Never run `gh api`.
- Never weaken the comparer. No DB change, no prod reads or writes, no new dependency.
- An exception needs a `reason` and is only for fake-data text or an owner decision (4-tries line, back arrow, tabs on Home error, Night-over and Refunded showing "No upcoming tickets"). Anything else that cannot match: leave it, list it in the handover as needing the owner.
- Do not edit scripts/screen-check.cases.mjs, the onboarding screens or the photo screens: another worker owns them.
- Push after each item (early pushes carry [skip preview]), updating the handover each time.

## Checks
npm run typecheck, npm run check:mojibake, unit tests for touched areas, every case in both cases files.
Handover docs/handover/screen-check-auth-tickets.md: one line per case (match, or the differences left and why), "Verified on real data", "Phone QA", minutes spent, number of redos.
