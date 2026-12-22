# BRIEF: About you phone box refuses UK numbers (P566)

Brief-version: 2
Branch: claude/organiser-signup-fixes
Fix-of: #3557
Design: no new screens or layout. Use the existing PhoneInput component (app tone). No new copy beyond one field error.
Size: 6 files, 150 lines
Repo: 123constante/bachata-website. Push to the existing branch claude/organiser-signup-fixes (PR 3557 is open). Never merge or approve.
Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`. Never run `gh api`.

## What main lacks
- About you uses the shared phone field -- grep: aboutYouPhone

## Problem (preview walk 2026-12-22 of 2c43e6f92, 390x844)
Typing a UK phone 07700900123 on "About you" and tapping Save: POST rpc/save_my_about_you_v1 answers 400 with message invalid_phone, and the screen shows "Something went wrong, try again." with no hint. Same screen on claim links (live on main).

## What to build
0. Write INVENTORY.md first (append a section to docs/handover/organiser-signup-fixes-inventory.md): every field and state of the About you screen, file:line cited, GAPs listed. End the handover with a coverage count against it.
1. AboutYouScreen.tsx: replace the plain phone Input with src/components/forms/PhoneInput.tsx (tone app, UK default, emits E.164). Give its input the data-testid / id the tests need; put the marker string aboutYouPhone in the id or testid. Check the chunk/bundle budgets still pass (EditScreen.tsx lazy-loads PhoneInput; do the same if the budget needs it).
2. aboutYouModel.ts validateAboutYou: a typed but invalid number blocks Save with a field error under the phone box. An empty box stays allowed. Typed input is never lost.
3. claimLinkApi.ts saveAboutYou: a server error whose message is invalid_phone shows the same field error, not the generic failed screen.
4. Check the "remove photo" x on a SAVED photo: the save code only sends a changed non-empty photo, so removing does nothing. If so, hide the x for a saved photo (the person can still replace it). If the x does work, leave it and say so.
5. One test each for 1-4 that fails before the fix. Run src/modules/organiser and PhoneInput tests, tsc, check-knip. Update docs/handover/organiser-signup-fixes.md with Verified / Not verified.

FAILURE LIST (test each): UK 07... number saves as +447...; half-typed number blocks Save; empty phone with email saves; server invalid_phone shows field error; failed save keeps every typed value.

## Files
src/modules/organiser/claim-link/AboutYouScreen.tsx
src/modules/organiser/claim-link/aboutYouModel.ts
src/modules/organiser/claim-link/claimLinkApi.ts
src/modules/organiser/claim-link/__tests__/aboutYouModel.test.ts
docs/handover/organiser-signup-fixes.md
docs/handover/organiser-signup-fixes-inventory.md
