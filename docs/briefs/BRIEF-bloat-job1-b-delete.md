# BRIEF bloat job 1, PR B: delete 40 dead source files, their tests and their guard-list lines

Size: 110 files, 12000 lines.
Branch: `claude/bloat-job1-b-delete`. ONE PR, ONE pass, removals only (plus the few small test edits named below). The size is over the normal worker limit on purpose: the owner approved one big delete PR (tap "Build this: Pro", 2026-12-10; precedent #2955, 37 files in one PR). Push in slices (one commit per group below) and stop at the context gate if you reach it.
No screen, flow, copy, money or database change, so this work has no design step.

Never run `gh api` in this repo (it waits on a permission prompt for ever). Read the two brief files with:
`git fetch origin brief/bloat-job1-b-delete && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-b-delete.md` and `git show FETCH_HEAD:docs/briefs/bloat-job1-checker-notes.md`.

`bloat-job1-checker-notes.md` is the detail: for every test and list below it gives the lines to remove and what must stay. Every line in it is a CLAIM made at commit 1b7b3dcee by a read-only checker. Re-read each file before you edit it; line numbers may have moved. Where the notes and this brief disagree, this brief wins.

## What this is
40 source files that nothing in the running site imports (import graph + 8 independent checkers + 1 critic: 40 of 40 dead). The routes /profile, /edit-profile and /onboarding already show Not Found; the live teacher, DJ and organiser areas live elsewhere and are not touched.

## Hard limits
- Do NOT change any file under `src/modules/dancer-app/` (a separate PR does that; mixing them fails `scripts/check-dancer-area-isolation.mjs`).
- Do NOT touch: `package.json` dependencies or the lockfile, `src/lib/featureFlags.ts`, `src/index.css`, any `CLAUDE.md`, `.claude/rules/**`, `docs/**`, `src/pages/PromoCodes.tsx`, `src/hooks/usePublicPromoCodes.ts`, `src/modules/event-page/sections/EventTicketsSection.tsx`, or the calendar files named in the root CLAUDE.md density exclusions. Later PRs own those.
- No `.skip`, no `.only`, no weakened assert on live code. A mixed test loses only the cases whose subject is a deleted file.
- The two JSON guard lists are edited BY HAND. Never run `node scripts/check-rpc-typing.mjs --write` or any other `--write` / `--update` mode: both guards are already red on main for unrelated files, and a rewrite would change entries this PR must not touch.
- Snapshots: remove obsolete entries by hand; never run a blanket `-u`.
- Use `git rm` for deletes. For edits to existing source files over 2 KB follow the repo's file-write rule (`scripts/safe-edit.py`; the pre-write hook prints the exact command).

## Do-not-start check (per file)
For each file in the list, before deleting it, run `git grep -n "<basename without extension>" -- src tests scripts e2e api` and confirm every hit is: the file itself, another file in this list, a test or list this brief tells you to delete or trim, a comment, or a name string in a guard (see the notes). A real import from a file that stays = that file is NOT dead: take it off your list, leave its tests alone, and name it in the first line of the PR body. Do not improvise a fix.

## The 40 files to delete
1. Old profile dashboards: `src/components/profile/` DJDashboard.tsx, DancerDashboard.tsx, OrganiserDashboard.tsx, TeacherDashboard.tsx, VideographerDashboard.tsx, ProfileDashboardLook.tsx, ProfileEntryRouter.tsx, ProfileSelector.tsx; `src/modules/profile/dashboardLabels.ts`.
2. Old pages: `src/pages/` EditProfile.tsx, Onboarding.tsx, Profile.tsx, PublicProfile.tsx, CreateVideographerProfile.tsx, DashboardPatternsDemo.tsx; `src/components/auth/AuthStepper.tsx`.
3. Vendor dashboard: `src/components/profile/VendorDashboard.tsx`; `src/pages/VendorDashboardPage.tsx`, `src/pages/VendorPortal.tsx`; `src/hooks/useUserIds.tsx`.
4. Helpers: `src/lib/` dancerEditorPayloads.ts, myDancerContact.ts, photoUrlColumn.ts, raffleWinState.ts, venueOpenStatus.ts; `src/hooks/useDirectoryCounts.ts`, `src/hooks/useFavouriteVenue.ts`.
5. UI parts: `src/components/ui/` checkbox.tsx, progress.tsx, slider.tsx; `src/components/PartnersMarquee.tsx` plus its 28 images `src/assets/partners/placeholder-1.png` to `placeholder-28.png` (delete the folder only after `git grep -n "assets/partners"` shows no other user); `src/components/organiser/GetListedHoloCta.css` and `GetListedHoloCta.tsx`.
6. Event page: `src/modules/event-page/bento/modals/JoinGuestListDialog.tsx`; `src/modules/event-page/sections/EventInfoSection.tsx`, `GuestListSection.tsx`.
7. Organiser: `src/modules/organiser/p3/data/shareState.ts`, `p3/events/EventsView.tsx`, `p3/v2/editorDraft.ts`; `src/modules/organiser-self-serve/selfServeApi.ts`.

## Tests (details per file in the notes)
- Delete whole (only subject is a deleted file): eventsView.test.tsx, eventsMatrix.test.tsx, shareEmptyCopy.test.ts, ProfileDashboardLook.test.tsx, levelRetired.dashboardPartner.test.tsx, EditProfileLevelRetired.test.tsx, tests/client/dancerDashboardCompletion.test.tsx, tests/client/vendorDashboardEventsTeamTiles.test.tsx, raffleWinState.test.ts, photoUrlColumn.test.ts, venueOpenStatus.test.ts, tests/dancerEditorPayloads.test.ts; e2e `tests/e2e/walk-p3-organiser-events.spec.ts` (with its MANUAL entry in `scripts/check-e2e-spec-coverage.mjs`, about line 97); e2e `tests/e2e/vendor-city-real-supabase.spec.ts` (with `scripts/run-real-vendor-e2e.mjs`, its one `package.json` scripts line, about line 108, and its coverage entry, about line 109). That one scripts line is the only `package.json` edit allowed.
- Trim, keep the live cases: dancerProfilePrivateColumns, myPersonaSurfaces, profileCompletion.matrix, AuthSignInOrganiserClaim, tests/regression/today/auth.today.test.tsx (and its 10 obsolete snapshot entries), src/lib/levelRetiredA2.test.ts (KEEP the save-builder cases, about lines 28-32: they are the only test of live code there), src/lib/uploadToR2.test.ts (CALLERS list), navV3Offsets, loginDeadEnds.table, tests/siteStructureS2e.test.ts, organiserDirectoryHiddenIds.test.ts (import about line 74, cases about lines 136 and 160, path in the list about line 180; the hidden-organiser checks on the live directory and sitemap stay), p3/v2 editorModel.s1c.test.ts (import line 3 and the one case that calls editorDraft), and the stale `vi.mock` lines of `organiser-self-serve/selfServeApi` (about 7 test files; remove the mock line only).
- Pinned suites: EDIT only, never delete or skip: SignInSelfClaim, AuthSignupDanceRole, AuthCallbackDanceRole, AuthCallbackFallback (and tests/client/authFunnelLaterSteps, tests/regression/today/authCallback.today where the notes name a line).
- Re-harness, do not drop: `src/modules/organiser/p3/events/raffle/__tests__/raffle.matrix.test.tsx`. It used a deleted screen as a harness for the LIVE `RaffleRow`. Render `RaffleRow` directly (see the notes, "DANGEROUS CASE"); all its asserts stay.

## Lists that go red if a stale line stays (same PR)
- `src/lib/__tests__/pageReachability.test.ts`: remove the 8 KNOWN_UNREACHABLE entries for deleted pages; keep the PromoCodes entry; re-point the two pin lines (about 172-173) from EditProfile.tsx to `src/pages/PromoCodes.tsx`.
- `src/lib/__tests__/navigateTargetsRoutable.test.ts`: remove the entries for deleted files and the deleted name in SIGN_IN_FILES (about line 60).
- `src/components/ui/__tests__/pickerAccessibleName.test.tsx`: remove the rows for deleted files.
- `scripts/rpc-typing-allowlist.json`: remove ONLY the `src/hooks/useFavouriteVenue.ts` entry (about lines 17-19).
- `scripts/onboarding-write-doors.json`: remove ONLY the `add_favourite_venue_v1` and `remove_favourite_venue_v1` entries.
- A pinned count that changes because of a removal: set the new count and say why in the PR body.
- Tidy (nothing needs it, do it last, skip if in doubt): the 7 stale seam lines and seam notes in `scripts/dancer-area-isolation-allowlist.json`; the two stale entries in `eslint.config.js` (about lines 25-26); comments in live files that name a deleted file as if it were live.

## Checks: baseline first
Before the first edit, on `origin/main`, run and save the output: `npx tsc --noEmit -p .` (error count), `npm run test:unit` (failed count), `npm run lint` (FAIL lines), `npm run build`. Some checks are red on main today for unrelated reasons. Your PR passes when: the tsc count is the SAME number; unit shows no failed test that main did not show; `npm run lint` shows no FAIL line that main did not show; `npm run build` passes; `node scripts/check-dancer-area-isolation.mjs` passes. A check that is still red after a trim: put that source file back, leave its test untouched, and say so in the PR body.

## PR body
Fill `.github/pull_request_template.md` in place. Include: every deleted file with its proof (the grep result or "import graph: no importer"); every test with its verdict (deleted / trimmed: which cases / re-harnessed / edited); base and head numbers for tsc, unit, lint; a filled `## Phone QA` section (sizes 390x844; "no screen changes: removals only"; an honest "Not verified"); under "Verified on real data": "No data read or written: removals of files with no importer." Also state:
- `pageReachability.test.ts` line 81 says of its listed pages "the owner decides what each one becomes": the owner decided on 2026-12-10 to delete the 8 pages removed here.
- `GuestListSection.tsx` held the only waitlist rules in the code ("spots left", "N on the waitlist"); it stays in git history.
- Left for later PRs: 3 unused `@radix-ui` packages, 2 dead flags in featureFlags.ts, the dead CSS class `.gl-pill--waitlist`, unused breadcrumb ids, doc mentions.
Label: look-only (no visible change).

## Done
All of the above in one PR from `claude/bloat-job1-b-delete` against `main`, checks equal to or better than the base, nothing under `src/modules/dancer-app/` changed. Push early and often; do not wait for a review.
