# Brief: Person template S3-2b: DJ page on the template (flag off)
Brief-version: 2
Branch: claude/person-template-s3-2b-dj-page
Size: 4 files, ~240 lines
Model: sonnet (page wiring behind a flag that is OFF; reads only, no saves)
Design: owner-approved mockup canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template", boards J-dj / J-dancer, K-dancer, Main); look source https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd board M1-list; spec docs/person-page/ARC.md.

## Goal
Person page template (spec: `docs/person-page/ARC.md`, switch `VITE_ENABLE_PERSON_TEMPLATE`, OFF in prod). S3-2a drew `DjCard`. This slice shows `/djs/:id` on the template when the flag is ON, the same way `src/pages/TeacherProfile.tsx` does for teachers (`TeacherTemplatePage`, lines ~73-117, and the branch at ~279-289). Flag OFF: the DJ page is byte-for-byte today's page and makes no new read.

## What main lacks
- No DJ template page: `DJProfile.tsx` never reads `flags.personTemplate` -- grep: DjTemplatePage
- extends: About on the template must read `dancer_profiles.bio` (the dancer's own words), never `get_public_dj_v1.bio` (the admin Description) -- src/pages/DJProfile.tsx

## Files
Only these 4:
1. `src/pages/DJProfile.tsx`
2. `src/components/dj/__tests__/djTemplatePage.test.tsx` (new; copy the harness of `djRolePage.test.tsx` in the same folder)
3. `src/modules/person-page/template/__tests__/views.test.tsx` (review 2680-r1 nit 1 only: in `describe('DjCard on real shapes')` add one row built via `personTemplateModel({ role: 'dj' })`: no dj_name, genres ['Bachata'], no gigs, loaded -> genre chips shown, no top border on the genres block, 'No gigs coming up'. Prove it bites: change the chips condition to `card.djName && card.genres.length`, run, see it fail, revert.)
4. `docs/person-page/ARC.md` (Slices: mark S3-2 done with this PR; S3-3 next)

## What to build
0. Inventory first: the DJ template's field list is the ARC Sources rows TOP, tabs, "DJ card" and About (`docs/person-page/ARC.md` Sources table) and the `PersonTemplateInput` fields in `src/modules/person-page/template/model.ts`. That list is the INVENTORY.md for this slice (no new file); report coverage (covered / total) in the PR body.
1. `DJProfile.tsx`: a `DjTemplatePage({ id, dj })` component (own component, so flag OFF makes none of its reads), copied from `TeacherTemplatePage`:
   - `usePersonSnapshot(id)`, `mounted` gate, `useProfileProgramAppearances('dj', mounted ? id : undefined, 1000)` (the page already makes this read; reuse its result by passing it in rather than calling the hook twice if that is simpler).
   - extras: `useQuery({ queryKey: ['public-dancer-extras', id], queryFn: () => fetchPublicExtras(id), enabled: mounted, retry: false, staleTime: 5 min })` from `@/modules/dancer-app/api/rpc`. Null (hidden profile) or error = no bio, no extras languages; never an error line (About is optional).
   - `personTemplateModel({ role: 'dj', id, roles: snap?.heldRoles ?? snap?.roles ?? ['dj'], teacherPagesOpen: flags.teacherDetail, team: snap?.organisers?.[0] ?? null, row: { entity_id: dj.id, first_name, surname, display_name: resolvePublicName(dj), city: dj.city_name, nationality_code: dj.nationality_code ?? null, bio: extras?.bio ?? null, languages: extras?.languages?.length ? extras.languages : dj.languages, instagram, website, dj_name, genres }, classes: appearances ?? [], today: londonTodayKey() })`. NEVER pass `dj.bio`; add a one-line comment saying why (admin Description).
   - card: `model.roleCard.kind === 'dj' ? <DjCard card={model.roleCard} eventsState={classesStateOf({ mounted, isLoading, isError, data })} /> : null`.
   - `PersonTemplateShell` with `buildBreadcrumbs('dj.detail', ...)`, `backHref="/djs"`, photo `personCardPhoto(null, firstPhoto(dj.photo_url))`, `tabsPending={!person.answered}`.
2. Branch order in `DJProfile`: `if (flags.personTemplate && !embedded && (isLoading || (dj && id && !error)))` comes FIRST (wins over personWorlds and personHub, as on the teacher page): loading = `PersonTemplateSkeleton` in the shell; loaded = `DjTemplatePage`. Missing / error falls through to the existing not-found states. `usePersonSnapshot` at the top stays gated as today (`worlds ? id : undefined`); the template page calls its own.
3. Tests (`djTemplatePage.test.tsx`, flag set ON per test and reset in afterEach; mock `fetchPublicExtras`):
   - flag OFF: today's page renders, `fetchPublicExtras` never called, no `pt-dj-card`.
   - flag ON, Julian shape (dj_name 'Mr M', 1 genre, 2 upcoming gigs, `bio: 'ADMIN DESCRIPTION'` on the DJ row, extras bio 'My own words'): card shows '2 gigs coming up', DJ name, 1 chip, 2 rows; About shows 'My own words' and NEVER 'ADMIN DESCRIPTION'.
   - extras null (hidden profile) and extras rejected: page renders, no About bio, no error text.
   - no name, no genres, no gigs: empty note 'No DJ details or gigs added yet.'.
   - loading DJ row: `PersonTemplateSkeleton` boxes, no card.
   - unknown DJ (rpc returns null): existing not-found text.

Prod facts (2026-12-01, counts only): 27 DJs, 6 with genres (max 1 each), 12 with no DJ name, 3 with a DJ `bio` (admin Description, must not show).

## Rules
- Flag OFF = no change: no new hook call outside `DjTemplatePage` that fires a request.
- HTML entities in JSX, never raw Unicode punctuation. Tap targets in px.
- Files over 2 KB go through `scripts/safe-edit.py` (the pre-write hook prints the call). Read this brief with git, never `gh api`.
- No other file. If a 4th file is needed, stop and explain in the PR.

## Checklist
- [ ] `npx vitest run src/components/dj src/modules/person-page` green (existing `djRolePage.test.tsx` / `djRoleShapes.test.tsx` unchanged and green)
- [ ] `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files
- [ ] `grep -n "bio: dj.bio" src/pages/DJProfile.tsx` shows no template line
- [ ] Browser walk 390x844 with the flag ON locally on a prod DJ with gigs and one with none; screenshots in the PR
- [ ] PR body from the template; Risk line: `look-only, flag off`; Verified block lists the prod counts; "Not verified" honest.
- [ ] Open ONE PR, do not merge.
