# REVIEW: website PR #2683 r1 (person template S3-2b: /djs/:id on the template, flag off, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2683-r1` from origin/main. Docs only: write `docs/review/2683-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 files, 120 lines (the review doc).
Design: S3-2b of the person page template (spec `docs/person-page/ARC.md`; approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN board J-dj). The builder's brief: `git fetch origin brief/person-template-s3-2b-dj-page && git show FETCH_HEAD:docs/briefs/person-template-s3-2b-dj-page.md` -- review against it. Page wiring behind flag VITE_ENABLE_PERSON_TEMPLATE, which stays OFF. Reads only, no saves.

## What to review
`git fetch origin claude/person-template-s3-2b-dj-page && git diff origin/main...FETCH_HEAD` (4 files: src/pages/DJProfile.tsx, src/components/dj/__tests__/djTemplatePage.test.tsx new, template/__tests__/views.test.tsx, docs/person-page/ARC.md). Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK+ (routing branch on a live page, flag OFF, no saves). Check:
1. Flag OFF = today's page byte-for-byte: no new hook call, query or fetch outside `DjTemplatePage`; `usePersonSnapshot` at the top still gated `worlds ? id : undefined`; `fetchPublicExtras` never called with the flag OFF (test proves it).
2. Branch order: template branch FIRST (`flags.personTemplate && !embedded && (isLoading || (dj && id && !error))`), wins over personWorlds/personHub, same as `TeacherProfile.tsx`. Missing / error falls through to the existing not-found states. Embedded use unchanged.
3. About reads `extras.bio` (dancer's own words) and NEVER `dj.bio` (admin Description); a comment says why. `grep -n "bio: dj.bio" src/pages/DJProfile.tsx` shows no template line. Extras null or rejected = no bio, no error text.
4. Model input matches the brief (roles from snapshot, languages extras-first then dj.languages, classes from appearances, `londonTodayKey()`); appearances read not doubled with flag ON (one `useProfileProgramAppearances` call per render path, or justified).
5. Card state via `classesStateOf`; loading = `PersonTemplateSkeleton` in the shell; breadcrumbs via `buildBreadcrumbs('dj.detail', ...)`, backHref `/djs`.
6. Tests cover every case in the brief (flag OFF, Julian shape with 'ADMIN DESCRIPTION' never shown, extras null/rejected, empty DJ, loading, unknown DJ); flag reset in afterEach. views.test.tsx nit row (genre-only DJ) bites: break the chips condition, run, see fail, revert.
7. Real prod shapes (read-only SELECT, counts only, prod `stsdtacfauprzrdebmzg`, via `node C:/Users/ecual/.claude/bin/prod-sql.mjs --read` if available, else reason from the brief's counts: 27 DJs, 6 with genres, 12 no DJ name, 3 with admin bio): every combination gives a non-blank page and no field twice. The builder did NO 390x844 walk and no fresh SELECT: do a 390x844 render check if you can (local dev with the flag ON), else say so under Not verified.
8. `npx vitest run src/components/dj src/modules/person-page` green (existing `djRolePage.test.tsx` / `djRoleShapes.test.tsx` unchanged and green); `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files.
9. Rules: HTML entities in JSX, no raw non-ASCII punctuation; tap targets explicit px; no hex outside tokens.ts; ARC.md marks S3-2 done, S3-3 next.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
