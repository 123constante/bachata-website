# BRIEF: photo nudge, Website job 3 of 3: stop page, privacy words, photo counts, P580, review lows

Branch: `claude/photo-nudge` (exists; jobs 1 and 2 are on it). Work on it and push to it. PR website#3572.
Model: opus. Never merge or approve. Stop after the push and report.
Size: 15 files, 1500 lines
Design: prototype/photo-nudge/spec/ cases 52 to 57 (json per case: exact CSS, sizes and text at 390x844; build from these, match every visible detail; nothing may spill sideways at 320 wide)
Brief-version: 2

## What main lacks
- changes: the stop-emails page -- grep: stop-photo-emails
- changes: the four photo counts -- grep: photo_reached

## Read first
- `docs/briefs/FEATURE-photo-nudge.md` on branch `brief/photo-web`: J8, J12, J13, the Stop page grid row, decisions 11, 14, 16, 20, the failure list lines "Counting" and "Email".
- `docs/handover/2026-12-23-photo-nudge-web2.md` (facts for job 3) and `...-web1.md`.
- `prototype/photo-nudge/INVENTORY.md` part 5 and `prototype/photo-nudge/part5.tsx`. Merge `origin/main` first. Never import from `prototype/`.
- Admin repo `docs/handover/photo-db.md`, "For the Website job" (the facts you need are copied below).

## Build (no switch; undo = revert)
1. Stop page at `/stop-photo-emails?t=<token>` on bachatacalendar.co.uk, same shape as today's erase page (`src/pages/EraseGuestEntry.tsx`). Opening it calls nothing; only its button calls `photo_nudge_stop_v1(p_token text)` (works signed out). It answers `{"ok": true}` (also on a repeat) or `{"ok": false, "reason": "link_not_valid"}`. Cases 52 to 57: asks first, stopped, waiting, bad or old or missing link, tap fails (words and the button stays), slow phone. The path must not be read as an event or city name (see `app/lib/eventRootForward.ts`, the way `advertising-stop` is listed).
2. Privacy page (`src/pages/Privacy.tsx`): the e-mail line becomes "to sign you in and to email you about your account"; "Cookies and analytics" gains: "A small cookie remembers for 3 days that you tapped Not now on the photo card."
3. Counts, through `trackAuthStep`: `('photo_reached','ok')`, `('photo_picked','ok')`, `('photo_refused','refused' | 'wrong')` (refused = face check, wrong = wrong file), `('photo_saved','ok' | 'error')`. On the photo screen and on sign-up question 8. Once per page load, nothing kept on the phone. A failed count never blocks a save. Update `tests/fixtures/auth-funnel-contract.sql` with the four names (the database change is already live) so the contract test still pins both sides. website#3571 (claude/organiser-doors-build) adds nine org_* names to the same two lists: add only the four photo names, and if origin/main already has org_*, keep both sets.
4. P580: the three "Photo uploaded!" toasts in `src/components/profile/AvatarUpload.tsx` go (the picture in the frame is the proof); each screen's own save message stays. Change the helper that waits for the old words (`tests/e2e-build/helpers/journeyHarness.ts` about line 454) in the same push.
5. Review lows:
   - `PhotoScreen.tsx` about line 135, `signInAgain` ignores a failed `signOut`: stay on the screen and say plain words.
   - `src/lib/authRouting.ts` about line 133: the festival and rating doors lack the dancer-area check. Fix it the same way `RsvpBlock` does.
   - `RsvpBlock.tsx` about line 255: `photoTo` needs the same dancer-area check.
   - At 320 wide the padlocked bottom tabs are cramped ("Home" and "Nights" touch, one padlock is clipped): `.pn-lock` in `photoNudgeCard.css`, `DancerAppShell.tsx` about line 242. 390 wide must not change.

## Rules
- Six situations for every screen touched and the matching failure-list lines: a test each.
- Do not edit `src/pages/AuthCallback.tsx` or `auth-otp-routing.ts` (another job owns them).
- A file outside `scripts/dancer-area-isolation-allowlist.json` that you must touch: add it there with one line why.
- Before the last push run what CI fails most: your tests, the funnel contract test, typecheck (`tsconfig.app.json`; `tsc -p .` checks nothing), lint on changed files, dancer-area isolation, the mojibake check.
- Do not use `gh`; write the PR body addition into `docs/handover/2026-12-23-photo-nudge-web3.md`.

## Files
src/pages/ (the stop page, Privacy.tsx)
the app's route table, app/routes.ts, app/lib/eventRootForward.ts
src/lib/trackAuthStep.ts
tests/fixtures/auth-funnel-contract.sql
src/modules/dancer-app/screens/photo/
src/modules/dancer-app/screens/onboarding/steps.tsx
src/components/profile/AvatarUpload.tsx
tests/e2e-build/helpers/journeyHarness.ts
src/lib/authRouting.ts
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/modules/dancer-app/shell/DancerAppShell.tsx
scripts/dancer-area-isolation-allowlist.json
tests for the above

## Six situations
- Signed out: the stop page works signed out; the photo screen asks for sign-in as today.
- No signal: the stop tap shows plain words and keeps the button.
- Reload or Back: opening or reloading the stop page stops nothing.
- Second save: a second tap on Stop answers stopped; a double tap calls once.
- Account type: the stop page does not look at the account; the doors keep job 2's rule.
- Off or not loaded: dancer area closed: the photo doors go where they went before this feature; the stop page still works.
