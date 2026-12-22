# BRIEF: Organiser Home jobs, review fix round (four findings)

Brief-version: 2
Branch: claude/home-jobs-fixes
Fix-of: #3549
Lane: careful, Opus (save path). Repo 123constante/bachata-website. Start from the branch head eb3cac0178, not main. Same PR; do not open another.
Model: opus. Kind: ui.
Size: 5 files, 150 lines
Design: no new screen.

Read this brief with `git fetch origin brief/home-jobs-fixes && git show FETCH_HEAD:docs/briefs/BRIEF-home-jobs-fixes-r2.md`. Never run `gh api`.

## What main lacks
- changes: kept Resend sheets cannot overwrite each other -- grep: lostReadyQueue

## Inventory first
Before editing, update docs/handover/home-jobs-fixes/INVENTORY.md (do NOT overwrite it): every read and write of the kept Resend state (ready, error, busyId, owner) and every place InviteReadySheet or R4ResendReady is drawn, file:line, with GAPs listed. End with a coverage count.

## Faults (verified against eb3cac0178; paths under src/modules/organiser/p3/r4/)
A. HIGH. useR4Jobs.ts ~106: `call.then` writes the single `ready` slot with no order or invite check. After the time limit frees the buttons the first call is still live.
   - Ana times out, Ben succeeds and his sheet is open, then Ana's late reply replaces it: Ben's new link is lost and his old one is dead.
   - Same teacher tapped twice: the older reply arriving last replaces the newer link with a rotated, dead one.
   Fix: keep unsent sheets in a queue (name it `lostReadyQueue` or keep that word in a comment), one entry per invite with the request's sequence number. A reply older than one already delivered for that invite is dropped (also after its sheet was closed), and must not clear a newer request's error. A reply for another teacher waits behind the open sheet, never replaces it. A newer reply for the same invite replaces that entry, and "Copied" resets (key the sheet by sequence).
B. LOW. useR4Jobs.ts ~93: the kept link and error are cleared only while a Resend consumer is mounted. Clear them on sign-out from an auth listener (or the app's existing sign-out clean-up), wherever the user is.
C. LOW. R4Shell.tsx ~158: the sheet opens over any Organiser page, including a form being filled in. The checklist says it shows when Home is next open: draw it only on match Home (matchHome and not pushed). The kept state must still survive meanwhile. Update the test that expects it on a pushed page.
D. LOW. useR4Jobs.ts ~114: Home Resend left useMutation, so the MutationCache `save_failed` report in src/App.tsx no longer fires. Report in the catch the same way (reportClientErrorLazy(e, 'save_failed')), once per failed tap.

## Files
src/modules/organiser/p3/r4/useR4Jobs.ts
src/modules/organiser/p3/r4/R4HomeBell.tsx
src/modules/organiser/p3/r4/R4Shell.tsx
src/modules/organiser/p3/r4/__tests__/r4HomeJobsFixes.test.tsx
docs/handover/home-jobs-fixes/INVENTORY.md
docs/handover/home-jobs-fixes/PR-BODY.md

## Not in scope
The event-page Resend in v2/ClassInvites.tsx (logged separately). Any other screen. No database, workflow or switch change.

## Tests (run each against eb3cac0178 first: it must fail there)
Two teachers, first reply late: second sheet stays, first shows after it is closed. Same teacher twice, older reply last: newer link stays, also after close. Sign out with Home not mounted, sign back in: nothing kept. Reply lands on a pushed page: no sheet there, sheet on return to Home. Failed Resend: reported once.

## Done
- tsc 0 errors in touched files; vitest src/modules/organiser passes; check:mojibake clean; knip clean.
- Update docs/handover/home-jobs-fixes/INVENTORY.md and PR-BODY.md lines that this changes. Say plainly that no browser walk was run. Last commit subject ends `[worker-done <ticket>]`.
