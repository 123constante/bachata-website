# Brief: Person template S3-3b: dancer page on the template (flag off)
Brief-version: 2
Branch: claude/person-template-s3-3b-dancer-page
Size: 3 files, ~200 lines
Model: sonnet (page wiring behind a flag that is OFF; reads only, no saves)
Design: owner-approved mockup canvas https://claude.ai/artifact/KjwRuYpoby1CdCnhbkdLPN ("Person page template", boards J-dj / J-dancer, K-dancer, Main); look source https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd board M1-list; spec docs/person-page/ARC.md.

## Goal
Person page template (spec: `docs/person-page/ARC.md`, switch `VITE_ENABLE_PERSON_TEMPLATE`, OFF in prod). S3-3a drew `DancerRoleCard`. This slice shows `/dancers/:id` on the template when the flag is ON, the same way `src/pages/TeacherProfile.tsx` does (`TeacherTemplatePage` ~73-117, branch ~279-289). Starts AFTER S3-3a is merged. Flag OFF: the dancer page is exactly today's page (PublicDancerPageV2) and makes no new read.

## What main lacks
- No dancer template page: `DancerProfile.tsx` never reads `flags.personTemplate` -- grep: DancerTemplatePage

## Files
Only these 3:
1. `src/pages/DancerProfile.tsx`
2. `src/pages/__tests__/dancerTemplatePage.test.tsx` (new; harness ideas from `src/modules/dancer-app/public-page/__tests__/route.test.ts` and `src/components/dj/__tests__/djRolePage.test.tsx`)
3. `docs/person-page/ARC.md` (Slices: mark S3-3 done with this PR)

## What to build
0. Inventory first: the dancer template's field list is the ARC Sources rows TOP, tabs, "Dancer card" and About plus the `PersonTemplateInput.dancer` doc comment in `template/model.ts` (it lists the mapping). That list is the INVENTORY.md for this slice (no new file); report coverage (covered / total) in the PR body.
1. `DancerProfile.tsx`: a `DancerTemplatePage({ id, view, extras })` component (`view` = `DancerPublicViewModel`, `extras` = `publicPage?.extras ?? null`):
   - `usePersonSnapshot(id)`; NO new RPC: bio and languages come from the loader's `publicPage.extras` (already fetched for today's page).
   - `personTemplateModel({ role: 'dancer', id, roles: snap?.heldRoles ?? snap?.roles ?? ['dancer'], teacherPagesOpen: flags.teacherDetail, team: snap?.organisers?.[0] ?? null, row: { entity_id: view.id, display_name: view.displayName, city: view.city, nationality_code: view.nationalityCode, bio: extras?.bio ?? null, languages: extras?.languages ?? null, instagram: view.connectLinks.instagram, website: view.connectLinks.website }, dancer: <mapping exactly as the doc comment: yearsDancing, partnerRole, favoriteStyles, favoriteSongs, achievements, lookingForPartner, partnerSearchRole, partnerSearchLevel, partnerYearsMin/Max, partnerPracticeGoals, partnerDetailsText>, classes: [], today: londonTodayKey() })`.
   - Email and phone stay PRIVATE (owner decision 2026-11-30): never pass `connectLinks.email`, never show a phone.
   - card: `model.roleCard.kind === 'dancer' ? <DancerRoleCard card={model.roleCard} /> : null`; shell with `buildBreadcrumbs('dancer.detail', ...)`, `backHref="/dancers"`, photo `view.avatarUrl`, `tabsPending={!person.answered}`.
   - `emitProfileView` keeps firing exactly as today (it sits above the branches; do not move it).
2. Branch order: `if (flags.personTemplate && !embedded && (isLoading || resolved.isLoading || (dancer && dancerView && !error)))` comes FIRST (wins over personWorlds and the publicPage branch): loading = `PersonTemplateSkeleton` in the shell; loaded = `DancerTemplatePage`. Missing / error falls through to the existing states. Embedded (/people/:id Dancing tab) keeps today's page.
3. Tests (`dancerTemplatePage.test.tsx`, flag ON per test, reset in afterEach):
   - flag OFF: PublicDancerPageV2 renders, no `pt-role-card`/dancer card.
   - flag ON, full shape with extras bio 'My own words' and languages: card sections + About bio + languages; no email text anywhere even when `connectLinks.email` is set.
   - `publicPage` null (extras not loaded): page renders, no About bio, no error text.
   - looking for partner with no years (2 of 4 prod rows): partner title only, no 'Partner experience'.
   - embedded: today's page, not the template.
   - loading: skeleton boxes; unknown dancer: existing not-found text.

Prod facts (2026-12-01, counts only): 196 dancers; bio 9, songs 4, looking for partner 4 (2 with no years range), achievements 6.

## Rules
- Flag OFF = no change, no new request.
- HTML entities in JSX, never raw Unicode punctuation. Tap targets in px.
- Files over 2 KB go through `scripts/safe-edit.py` (the pre-write hook prints the call). Read this brief with git, never `gh api`.
- No other file. If a 4th file is needed, stop and explain in the PR.

## Checklist
- [ ] `npx vitest run src/pages src/modules/person-page src/modules/dancer-app` green
- [ ] `npx tsc -p tsconfig.app.json --noEmit` 0 errors in branch files
- [ ] `grep -n "connectLinks.email" src/pages/DancerProfile.tsx` shows no template line
- [ ] Browser walk 390x844 with the flag ON locally on a prod dancer with partner block and one with nothing; screenshots in the PR
- [ ] PR body from the template; Risk line: `look-only, flag off`; Verified block lists the prod counts; "Not verified" honest.
- [ ] Open ONE PR, do not merge.
