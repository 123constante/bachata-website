# Person template S1b handover

Done: `template/PersonTemplate.tsx` (shell, back row, TOP, tabs, role-card slot, About with 6-line clamp + More, skeleton),
`template/TeacherCard.tsx` (years headline, style chips, next classes max 3, empty / no-classes notes),
`template/__tests__/views.test.tsx` (9 tests), `TeacherProfile.tsx` branch on `flags.personTemplate`
(additions only; zero lines removed, so the OFF page is byte-for-byte the old one), `middleware.ts`
`/teachers/*` returns `next()` when `process.env.VITE_ENABLE_TEACHER_DETAIL === 'true'`.

Notes for S2/S3:
- Team tab: the page passes `snapshot.organisers?.[0]`; `loadPersonSnapshot` fills `organisers` only when
  `flags.hubOrganiserCard` is ON, so with that flag OFF no Team tab shows (Julian's Team tab, walk below).
  S2 owns the Team rule.
- Roles come from `snapshot.heldRoles ?? snapshot.roles`; while the snapshot is in flight the tab row's
  44 px is held (`tabsPending`).
- Model untouched (review nits N1-N3 still owed to S2). No levels passed or rendered.
- Missing/error: falls through to the existing not-found branch (or the world Missing state when personWorlds ON).

Walk (local dev, prod data, both flags ON, 390x844): Julian Mr M (tabs Teacher/DJ/Dancer, 1 class,
no bio row, Spanish, English), Anna Galenda (17 years teaching, 6 chips, 1 class, IG only). Kike & Nahir
not found by name in `dancer_profiles` (read-only search), not walked.

Gates (local): template tests 24/24; tsc app/node 0 errors in branch files; eslint 0 errors in branch files.
`npm run pre-ship` RED on items not touching these files: the 4 lint links red on main; 17 unit tests in
5 files that need a live DB or a different sandbox (tests/eventViewCompat, latestEvents, occurrenceProgram,
publicEventPageLineup contract tests; tests/integrityCouldNotRun); bundle-budget over on home (/city/:slug,
215.5 vs 215 KB) and event (/event/:id, 389.2 vs 383 KB) and first-load-requests -- routes that do not import
any file in this PR; not compared against a main build here (Not verified).
PR: not opened by the worker (no allowed GitHub tool: `gh api` banned by the dispatch, porcelain refused).
PR body: docs/person-page/S1b-pr-body.md (ready to paste).
tsc run on the final commit's tree (tsconfig.app.json + tsconfig.node.json): 0 errors in branch files.
