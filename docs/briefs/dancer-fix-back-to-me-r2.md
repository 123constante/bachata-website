# Brief: fix review findings on PR #2851 (dancer-fix-back-to-me)

Work and push ONLY on existing branch `dancer-fix-back-to-me` (fetch it, check it out; never another branch). Read `docs/briefs/dancer-fix-back-to-me-handover.md` on that branch and the original brief (`brief/dancer-fix-back-to-me`, `docs/briefs/dancer-fix-back-to-me.md`).
Size: 5 files, 250 lines

Flag `dancerBackToMe` stays default OFF. Flag off must change nothing.

## Fix these (independent review of 326bf659d said FAIL)

1. `/account/areas` (`src/modules/areas/home/YourAreasPage.tsx` via `AreaFrame`) does NOT use `GlobalLayout`, so Back to Me never shows there. Mount `BackToMe` from `AreaFrame` (or its back prop) when the flag is on and the viewer is a dancer.
2. `GlobalLayout` hides the old chevron for everyone when the flag is on, but `BackToMe` renders null for organiser-only, signed-out, while loading, and on read failure, so those users get no back control (My attendance has `backHref` DANCER_HOME_PATH). Hide the chevron only when `BackToMe` actually renders (move the chevron fallback into `BackToMe`, or have it report that it rendered).
3. Tests: every test runs flag-off. Add flag-ON render tests (mock flags): GlobalLayout on each of the five paths (dancer sees Back to Me and no chevron; organiser-only and signed-out still see the chevron or back control); AccountSettings hides "Back to Options" and shows the 44px Sign out button; MyAttendance heading; Your areas shows the link.
4. (Stale comments in ProfileSwitcher, ProfileSwitcherR4, optionsModel: NOT in this job, over the 5-file cap; leave them.) Name review 789 S1 in the handover instead.

A user with both dancer and organiser profiles gets no link: keep as is, note it in the handover.

## Before stopping
`npx tsc --noEmit -p tsconfig.app.json` (0 errors in touched files), `npx vitest run` on touched dirs, `npm run check:mojibake`. Append what you did to the handover doc. Final commit subject ends with the done signal the dispatch prompt names; push; never push again.
