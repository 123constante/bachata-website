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

---

# A2: review BLOCK on PR 3506 fixed [dt_f163b8b1fdac]

Brief: brief/home-simple docs/briefs/BRIEF-home-simple-a2.md (sha 31ec095). Code commit 6dce7e5 on claude/home-simple-a.

## Done
1. HIGH, one jobs call: `R4JobsProvider` (R4HomeBell.tsx) makes the ONLY `useR4Jobs` call; R4Shell mounts it around the top bar and the screen when match Home + bell flags are on (not on pushed screens). Hero (R4Home -> R4HomeMatch) and bell (R4HomeTopBar) read `R4JobsCtx` / `useR4JobsShared()`. InviteReadySheet is drawn once by the provider, so a hero Resend now shows it. One busy state: the second tap from hero or bell is ignored. The fixture page reads the context too (no own call). Inventory: home-simple-a-inventory.md "A2 inventory".
2. MEDIUM, bell not drawn: provider off -> context null -> R4Home passes the old inline `WaitingList short` to R4HomeMatch and jobs = R4_NO_JOBS, so the hero shows no job and there is no "N more jobs" button (also guarded by `!waiting`). Finding: with the bell off the jobs live in the old inline list only (one resend path, no duplicate of the first job in hero + list).
3. MEDIUM, drafts: spec 08 has no draft job (hero "Next job" is a live event; drafts sit under "More: drafts, ..."). `r4JobsOf` now drops lifecycle draft rows, the old WaitingList `short` rule, so a draft can never be both the hero and in the Drafts block. Kinds left as jobs: dates, photo, resend, teachers, answer ('place' / 'event' were draft-only). Bell pip for OTHER pages still uses todosOf (counts drafts there): left as is, it is SD1's count.
4. LOW: join-request read enabled only for isJobEditor(role); its error/pending count only for editors. Prod note: organiser_home_v1 returns only owner/manager pages (entity_members member_role IN owner, manager) and prod has 0 viewer rows, so a viewer never reaches Home today; the guard is defensive.
5. LOW: Home mount (provider mount) also invalidates ORGANISER_HOME_KEY, with cancelRefetch false so a first load in flight is not doubled.

## Real-data shape survey (prod stsdtacfauprzrdebmzg, read-only SELECT, counts only)
- entity_members organiser roles: owner 34, manager 49, viewer 0.
- Users holding 2+ pages (owner/manager): 4 (other-page bell rows are real).
- Pages (owner/manager): 58; pages with 0 series: 6 (Welcome hero); max series on a page: 45 (lists over the cap exist).
- Photo-job proxy (non-draft, non-cancelled, no cover, any age): 0 -> 52 pages, 1 -> 4, 2-5 -> 0, 6+ -> 2 (bell cap + "and N more" will be hit). Proxy over-counts: it includes archived/ended, which todoSeriesIdsOf drops.
- Drafts: 7 series in all, on 3 pages, none with 6+.
- Series lifecycles: live 79, ended 42, archived 671, paused 2, draft 7.
- Not surveyed: dates jobs (needs occurrence reads), waiting invites, no-teacher classes, open join requests.

## Verified
- vitest r4 __tests__ + the other R4Shell renderers (p3/new matchCreatePicker, tickets3 ticketList.routes, profiles switchPillV2): 61 files, 2162 tests pass.
- New `__tests__/r4HomeJobsShared.test.tsx` (10, real provider + top bar + R4HomeMatch + real InviteReadySheet): hero Resend success shows the sheet; hero Resend fail shows the error in the hero; double tap hero x2 + bell rows = one send, both say Sending; "N more jobs" opens the bell; viewer: no join read, no error line; owner gets join jobs; Home key invalidated on mount; bell flags partly off: r4HomeBellOn false, provider off = null context and no reads, inline list drawn and no "N more jobs".
- tsc run on 6dce7e5: 0 errors (whole project).
- check:mojibake clean.
- npm run lint: 8 links fail (rpc-typing, years-dancing-formatter x2, wallclock-brand, journey-grid, social-word, runtime architecture, onboarding unknown-write-rpc on raffle/guestlist files); none names a branch file. Not compared against main.

## Not verified
- Browser walk 390x844: not done (brief: the planner walks it).
- New tests were not run against the unfixed code: the shared provider API they mount did not exist before; the bug is shown by the inventory (two calls, sheet only in the bell).
- PR 3506 body not edited and checks per job not read: the dispatch forbids gh api from here.
- Repo .githooks were not executable in this sandbox, so pre-commit / pre-push did not run.
- Full pre-ship not run.

## A3: knip fix (two unused exports)
- INVENTORY: importers of isJobEditor / shortJobDay across src/ outside useR4Jobs.ts: none (grep -rnE). Both are used only inside useR4Jobs.ts (lines 42, 45, 96).
- Removed `export` from both in src/modules/organiser/p3/r4/useR4Jobs.ts. Nothing else changed.
