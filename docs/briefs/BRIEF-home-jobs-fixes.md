# BRIEF: Organiser Home jobs: six fixes to Resend, bell errors and signed-out Delete

Brief-version: 2
Lane: careful, Opus (save path). Repo 123constante/bachata-website. Branch `claude/home-jobs-fixes` from origin/main. One PR.
Model: opus. Kind: ui.
Size: 12 files, 390 lines
Design: Home mockup v15 https://claude.ai/artifact/JMCTuiPTPHWs5xcVH1vs1G (no new screen). New error marks use the app's one standard error style (same look as the existing hero error line).

Read this brief with `git fetch origin brief/home-jobs-fixes && git show FETCH_HEAD:docs/briefs/BRIEF-home-jobs-fixes.md`. Never run `gh api`.

## Inventory first
Before editing, write docs/handover/home-jobs-fixes/INVENTORY.md: every jobs.failed / loading / resend / InviteReadySheet use, with a coverage count.

## What main lacks
- changes: one shared signed-out check for Delete and Resend, named isSessionEndedError -- grep: isSessionEndedError
- changes: a Resend with no reply fails with the old-link warning -- grep: old link may have stopped working
- changes: a failed jobs read is shown with Try again, loaded rows kept -- grep: Could not load some jobs
- changes: a closed invite says so and leaves the list -- grep: This invite is closed

## Fault detail
Each verified by review of origin/main 25a0733ce; paths under src/modules/organiser/p3/.
1. r4/useR4Jobs.ts ~117: Resend succeeds server-side but the new link is lost if the organiser leaves Home before the reply (R4JobsProvider turns off), or if the invite has left invites.data. The old link is already dead. Capture the invite details at tap time and hold the result somewhere that survives leaving Home, so InviteReadySheet still shows.
2. r4/useR4Jobs.ts ~115: offline Resend pauses forever on "Sending...". Set networkMode 'always', as shared/useOwnerCommand.ts does, so it fails with the error line.
3. r4/R4HomeBell.tsx ~99 and r4/useR4Jobs.ts ~124: a failed join-requests or invites read looks like "no jobs". Show a visible error mark on the bell and a line with Try again in the hero, and keep the rows that did load.
4. r4/useR4Jobs.ts ~131: bell says "Nothing waiting for you." while invites still load. Include invites.isPending in loading when organiserClassInvites is on.
5. r4/R4HomeBell.tsx ~62: a Resend failure on a non-hero row is invisible once the bell is closed. Show it outside the panel.
6. data/deleteDraft.ts ~21: signed-out Delete gets 42501 / PGRST301 / "JWT expired", not not_signed_in. Show SESSION_ENDED for those, as model/addMonth.ts does. But a signed-in non-owner still gets "Only the owner can delete a draft." (permission_denied: prefix). Resend shows SESSION_ENDED for the same signed-out errors.

## How (checked 2026-12-22; wins over the items above where they differ)
- Tests first: run each new test against the unfixed code.
- Signed-out: `must()` in v2/ClassInvites.tsx:13 throws only the message, so keep the error code. One shared signed-out check for Delete and Resend: code 42501 or PGRST301, or message "jwt expired" / authentication_required / not signed in (see model/addMonth.ts:128, tickets/promo/promoModel.ts:104). A message starting `permission_denied:` is NOT signed out, even with code 42501, except `permission_denied: authentication_required`. Start from the local isSignedOutError in tickets/promo/promoModel.ts:105: move it to the new shared helper as isSessionEndedError and import it back there; do not keep two copies. The event-page Resend (ClassInvites.tsx:161) shares this code: test it too.
- Kept link: the calendar link unmounts R4Shell and a pushed page unmounts R4JobsOn, so hold invite details (captured at tap) and the result ABOVE the Organiser screens (module store or mutation cache with mutationKey + gcTime Infinity). Memory only, tied to the signed-in user, cleared at sign-out.
- No reply: `networkMode: 'always'` covers offline only. Add a time limit with `withTimeout` and `SAVE_TIMEOUT_MS` (src/modules/organiser/shared/venueAdd.ts:196). Offline or timeout words: "No reply. The old link may have stopped working. Tap Resend again." A reply that lands after the limit still shows the sheet.
- invite_closed: "This invite is closed. They may have joined already.", re-read the list, no Try again.
- A Resend error names the teacher and stays visible after the row has left the list; with the bell closed it shows in the hero under the button.
- Failed read: rows that loaded stay; bell shows "!"; hero shows "Could not load some jobs. Try again". Track loading and failure per read. The no-teachers read stays silent.

## Files
- src/modules/organiser/p3/v2/ClassInvites.tsx
- src/modules/organiser/p3/data/ (one new small signed-out helper)
- src/modules/organiser/p3/r4/useR4Jobs.ts
- src/modules/organiser/p3/tickets/promo/promoModel.ts
- src/modules/organiser/p3/r4/R4HomeBell.tsx
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/R4Home.tsx
- src/modules/organiser/p3/r4/R4Shell.tsx
- src/modules/organiser/p3/r4/r4HomeMatch.css
- src/modules/organiser/p3/data/deleteDraft.ts
- src/modules/organiser/p3/r4/__tests__/ and data tests
- docs/handover/home-jobs-fixes/INVENTORY.md

## Not in scope
Any other screen, hero face, Switch pill or sheet. No database, migration or workflow change. No new switch.

## Failure list (each has a test, run against unfixed code first)
Resend then leave Home then reply: sheet still shows with the new link. Resend offline: error, buttons re-enabled. One read fails: other rows stay, error visible. Invites pending: no empty line. Resend fails with bell closed: error visible. Delete with 42501 "permission denied for function": sign-in-ended words. Delete with `permission_denied:` (non-owner): owner-only words. Resend signed out (Home and event page): sign-in-ended words. Resend then calendar link then reply, return: sheet shows. Resend with no reply: fails after the time limit. Sign out then another user: no kept link or error. invite_closed: closed words, row gone.

## Done
- tsc 0 errors in touched files; vitest src/modules/organiser passes; check:mojibake clean; knip clean.
- PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:).
- Say plainly that no browser walk was run (the planner walks it). Last commit subject ends `[worker-done <ticket>]`.
