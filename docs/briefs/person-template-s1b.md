# WEBSITE: Person page template S1b -- views + teacher wiring (switch OFF)

Repo 123constante/bachata-website. Branch `feat/person-template-s1b` from origin/main. One PR.
Never run `gh api` (it hangs on a permission prompt). Read files on brief branches with
`git fetch origin <branch> && git show FETCH_HEAD:<path>`.

READ FIRST, it is the spec and wins over everything else: `docs/person-page/ARC.md` on main
(merged with S1a, PR #2655). Also read `docs/person-page/S1a-handover.md` and the S1a review
`git fetch origin claude/review-2655-r1 && git show FETCH_HEAD:docs/review/2655-r1.md` (nits N1-N3).

S1a already built (on main, do not rewrite): `src/modules/person-page/template/model.ts`,
`tokens.ts`, `__tests__/model.test.ts`, `flags.personTemplate` (OFF).

Design: owner-approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page
template"; boards Main, J-teacher, A-teacher, K-teacher). Look = board M1-list on
https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd. Order on the page: TOP, tabs, ROLE CARD, then ABOUT.
The Team tab itself is S2: render whatever `model.tabs` returns, add no rule of your own.

Size: max 5 files, 400 lines.

## Build

1. `src/modules/person-page/template/PersonTemplate.tsx` -- renders `model.top` (photo or initials,
   name, flag chip, city), `model.tabs` (`<nav aria-label>`, current tab `aria-current="page"`,
   44 px explicit-px tap targets; no tab row when the model gives none), a role-card slot, then
   `model.about` (About me clamp 6 lines + 44 px "More" button; rows hidden when empty). Only
   colours from `tokens.ts`. HTML entities in JSX, never raw Unicode punctuation. Skeleton the
   same shape as the page (no layout jump).
2. `src/modules/person-page/template/TeacherCard.tsx` -- renders `model.roleCard` for `teacher`:
   years headline, styles chips (wrap, no "+N"), next classes (max 3, from the model), empty note.
3. `src/pages/TeacherProfile.tsx` -- when `flags.personTemplate` is ON, build the model from the
   data this page already loads (teacher RPC row, `useProfileProgramAppearances('teacher', id)`,
   roles, organisers) with `today = londonTodayKey()`, and render `PersonTemplate` + `TeacherCard`.
   OFF = the page exactly as today (prove with a test or a diff that the OFF branch is untouched).
   Missing/error = the existing Missing state.
4. `middleware.ts` -- per ARC "SEO / sharing (S1)": when `VITE_ENABLE_TEACHER_DETAIL === 'true'`
   at runtime, return `next()` for `/teachers/*` so bots get the real SSR page; OFF keeps today's
   bot card. Follow the existing `gateEnv` pattern near line 387. Prove the env var is readable in
   the Edge runtime on the preview; if it is not, use a non-VITE twin and say so in the PR.
   Do NOT remove the matcher entry (that is S5).
Do NOT touch `model.ts` (review nits N1-N3 go to S2). The teacher RPC has no levels field, so pass
no `levels` and render no levels row.

No migration, no RPC change, no save path, no admin screen. Switch OFF; prod unchanged.

## Done

- `npm run test:unit -- template` green; `npm run lint` links green (4 links red on main on untouched
  files per S1a: check:no-social-word, lint:architecture, check:rpc-typing, check:onboarding-write-doors
  -- say if still red on main and not caused by you); `npm run pre-ship` green.
- Contrast pairs used measured and listed in the PR (>= 4.5:1).
- One EARLY checkpoint push (`[skip preview]`) once tests pass, then the final push. Never end a turn
  with work unpushed or a background task running.
- PR from `~/.claude/docs/pr-body-template.md` shape with "Verified on real data" block and honest
  "Not verified". The owner-day preview walk (390x844, Julian Mr M, Anna Galenda, Kike & Nahir with
  both flags ON) is done by the orchestrator after the PR; list it under Not verified.
