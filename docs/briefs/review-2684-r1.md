# REVIEW: website PR #2684 r1 (person template S3-3b: /dancers/:id on the template, flag off, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2684-r1` from origin/main. Docs only: write `docs/review/2684-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 files, 120 lines (the review doc).
Design: S3-3b of the person page template (spec `docs/person-page/ARC.md`; approved canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN boards J-dancer / K-dancer; look source https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd board M1-list). The builder's brief: `git fetch origin brief/person-template-s3-3b-dancer-page && git show FETCH_HEAD:docs/briefs/person-template-s3-3b-dancer-page.md` -- review against it. Page wiring behind flag VITE_ENABLE_PERSON_TEMPLATE, which stays OFF. Reads only, no saves.

## What to review
`git fetch origin claude/person-template-s3-3b-dancer-page && git diff origin/main...FETCH_HEAD` (3 files: src/pages/DancerProfile.tsx, src/pages/__tests__/dancerTemplatePage.test.tsx new, docs/person-page/ARC.md). Put the PR head sha in the doc as `head <sha>` (expected 683417e).

Depth: QUICK+ (routing branch on a live page, flag OFF, no saves). Check:
1. Flag OFF = today's page byte-for-byte: no new hook call, query or fetch outside `DancerTemplatePage`; `usePersonSnapshot` only inside the template page (or gated so flag OFF makes no call); test proves PublicDancerPageV2 renders with the flag OFF.
2. Branch order: template branch FIRST (`flags.personTemplate && !embedded && (isLoading || resolved.isLoading || (dancer && dancerView && !error))`), wins over personWorlds and the publicPage branch, same as `TeacherProfile.tsx`. Missing / error falls through to the existing not-found states. Embedded (/people/:id Dancing tab) unchanged.
3. NO new RPC: bio and languages come ONLY from the loader's `publicPage.extras` (extras.bio, extras.languages). Admin Description is never read. `publicPage` null = no About bio, no error text.
4. Email and phone stay PRIVATE: `grep -n "connectLinks.email" src/pages/DancerProfile.tsx` shows no template line; no phone anywhere in the template path; test asserts no email text when `connectLinks.email` is set.
5. Dancer mapping matches the `PersonTemplateInput.dancer` doc comment in `template/model.ts` field by field (yearsDancing, partnerRole, favoriteStyles, favoriteSongs, achievements, lookingForPartner, partnerSearchRole, partnerSearchLevel, partnerYearsMin/Max, partnerPracticeGoals, partnerDetailsText). Report coverage covered / total.
6. `emitProfileView` not moved and still fires once per view on every branch (diff shows it untouched above the branches).
7. Shell: `buildBreadcrumbs('dancer.detail', ...)`, `backHref="/dancers"`, photo `view.avatarUrl`, `tabsPending={!person.answered}`; loading = `PersonTemplateSkeleton` in the shell; card = `DancerRoleCard` only when `model.roleCard.kind === 'dancer'`.
8. Tests cover every case in the brief (flag OFF, full shape, publicPage null, looking-for-partner with no years = no 'Partner experience', embedded, loading, unknown dancer); flag reset in afterEach. Bite test: break the no-years condition or the email exclusion, run, see fail, revert.
9. Carried nit from 2682-r1 (nit 2): a HEADLINE-ONLY dancer (name + city, nothing else: the most common prod shape) must not render an empty card body wrapper or blank box. Check in a test or render; if it does, it is a NIT unless it shows a visible blank box on the page (then BLOCK).
10. Real prod shapes (read-only SELECT, counts only, prod `stsdtacfauprzrdebmzg`, via `node C:/Users/ecual/.claude/bin/prod-sql.mjs --read` if available, else reason from the brief's counts: 196 dancers; bio 9, songs 4, looking for partner 4 (2 with no years range), achievements 6): every combination gives a non-blank page and no field twice. The builder's commit has no Verified notes: do a 390x844 render check if you can (local dev with the flag ON) on (a) a dancer with the partner block, (b) an empty dancer, (c) a headline-only dancer; else say so under Not verified.
11. `npx vitest run src/pages src/modules/person-page src/modules/dancer-app` green (existing dancer-app public-page tests unchanged and green); `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files.
12. Rules: HTML entities in JSX, no raw non-ASCII punctuation; tap targets explicit px; no hex outside tokens.ts; ARC.md marks S3-3 done (S3 complete).

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
