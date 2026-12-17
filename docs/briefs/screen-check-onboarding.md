Screen check: 15 new sign-up cases, and the screens made to match

Brief-version: 1
Branch: claude/screen-check-onboarding
Size: cases file plus poster screens, ~500 lines
Model: opus (big job; earlier split workers stopped partial)
Design: approved screens, specs docs/design/signup-poster/spec/*.json on branch brief/signup-poster (git fetch origin brief/signup-poster, git show; never gh api). How to run: docs/screen-check.md.
Inventory first: write INVENTORY.md (local, not committed) listing each case below and each difference; report coverage in the handover.

## Why
The owner wants every sign-up screen to match its mockup before release. These states have a spec but no screen-check case, so nobody has compared them.

## What main lacks
- changes: no case for these states in scripts/screen-check.cases.mjs -- grep: Partner-question

## What to build
1. Add one case per spec to scripts/screen-check.cases.mjs: Back-again, Bio, Camera-off, Done, Lead, Loading, No-city-match, Partner-question, Partner-sheet, Photo-added, Photo-refused, Roles-once, Save-failed, Styles, Years. Fake data only.
2. For every difference, fix the app so the screen matches the spec (poster switch on only; switch-off screens must not change).
3. Clear the leftover `div.face` / `span` own-text differences on Photo-compulsory, Crop-photo, Offline and Photo-not-saved (docs/handover/screen-check-wrapper.md).

## Rules
- Never run `gh api`.
- Never weaken the comparer. No DB change, no prod reads or writes, no new dependency.
- An exception needs a `reason` and is only for fake-data text or an owner decision (4-tries line, back arrow). Anything else that cannot match: leave it, list it in the handover as needing the owner.
- App changes stay under src/modules/dancer-app/. If a file elsewhere is needed, name it in the handover and stop on that item.
- Do not edit scripts/screen-check.auth.cases.mjs or scripts/screen-check.tickets.cases.mjs, or the tickets screens or shell: another worker owns them.
- Push after every 3 cases (early pushes carry [skip preview]), updating the handover each time.

## Checks
npm run typecheck, npm run check:mojibake, unit tests for touched areas, every case in scripts/screen-check.cases.mjs.
Handover docs/handover/screen-check-onboarding.md: one line per case (match, or the differences left and why), "Verified on real data", "Phone QA", minutes spent, number of redos.
