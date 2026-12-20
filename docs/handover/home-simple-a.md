# Handover: home-simple job A (jobs list + bell, Design 2) [dt_5bed510eeb4e]

Branch `claude/home-simple-a`. Status: PARTIAL (code + tests done; browser walk and PR not done: context cap).

## Done
- `useR4Jobs.ts` (new): one jobs list. Pure `r4JobsOf` (all 7 kinds, uncapped, real role: join requests for owner/manager only; cancelled events dropped by todoSeriesIdsOf; flags off = no invite/no-teacher rows) plus one row per OTHER page with to-dos (SD1). Hook: count = this page's jobs + other pages' to-dos, cap 5 + "and N more", `failed` (never a false 0 when a read failed with no last list), retry, Resend in place (busy id, error, InviteReadySheet, second tap ignored), invalidates the job reads on Home mount (back from a job screen).
- `r4Model.ts`: `r4WaitingOf` takes an optional `cap` (default unchanged).
- `R4HomeBell.tsx` (new): `R4HomeTopBar` (44px items in a 64px bar: calendar link, "Organiser", bell, Switch pill) + `R4HomeBell` (pip, dropdown specs 11/12/13, error line + Try again, Escape/outside tap close, focus back to bell, tap navigates and closes) + `R4BellPanel`.
- `R4Shell.tsx`: top bar on Home only when organiserMatchHome + switchPillV2 + switchSheetV2 + dashboardSwitchR4. Other tabs keep R4Header untouched.
- `R4Home.tsx`: calls useR4Jobs once, passes `jobs` to R4HomeMatch. Non-match WaitingList unchanged.
- `R4HomeMatch.tsx`: Design 2 hero (specs 07 Welcome, 08/09/13 Next job + "N more jobs under the bell" which opens the bell, 10 Next event + All events, 27 error look). Tonight / after / sales off / Stripe / draft keep their current card (later jobs). The "Home" h1 is dropped when the Design 2 hero shows. "Next 3 events", Drafts and the profile tile stay (the spec's "More: drafts, events, your profile" is specs 23-25, not this job). Inline waiting list removed (it lives in the bell).
- Tests: `__tests__/r4HomeJobsBell.test.tsx` (18), `matchHomeShell.flag.test.tsx` +2; old tests updated to the `jobs` prop. r4 suite: all pass.
- Inventory: `docs/handover/home-simple-a-inventory.md` (22/22).

## Verified
- vitest `src/modules/organiser/p3/r4/__tests__`: all pass (2108 before new file + 20 new).
- tsc run on ecb32d8: 0 errors in branch files.
- Pre-push full vitest: first push blocked by G1 guard (short day literals in useR4Jobs.ts, fixed ecb32d8) and tests/integrityCouldNotRun.test.ts, which fails only because the sandbox sets NODE_PATH to a global node_modules with typescript (passes with NODE_PATH empty); final push ran with NODE_PATH empty.
- check:mojibake: clean.

## Not verified
- Browser walk at 390x844 (bell closed 0/3, open 4, empty, cap, error): NOT done.
- Real-data shape survey (Supabase read-only): NOT done.
- Full `npm run pre-ship` / lint chain: not run by hand (pre-push hook ran on push).
- PR not opened (brief forbids gh api here); PR body labels below for whoever opens it.
- Hero for the "Next event" face uses the existing selling card sub; spec 10 words otherwise matched by eye only.

## Next steps
1. Open the PR from `claude/home-simple-a`, body with the label lines from the dispatch prompt.
2. Walk 390x844 on the preview with organiserMatchHome + organiserHomeV2 + pill flags on.
3. Shape survey: pages with 0/1/5/6+ jobs, owners with two pages, viewer roles.
