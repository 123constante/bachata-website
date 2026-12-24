# Brief: WEBSITE: teachers list review fixes
Brief-version: 2
Branch: claude/teachers-list
Fix-of: #3599
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR, one push.
Size: 5 files, 120 lines

Read this brief with git fetch + git show. Never run `gh api` (it hangs on a permission prompt).
Merge origin/main into the branch first (#3598 is merged; a trial merge was clean).

## Goal
Fix the round 1 review block on PR #3599.

## What main lacks
- A failed refetch of the city name keeps the "Tell us" form and its typed text -- grep: requestedQuery.data === undefined

## Files
- src/pages/Teachers.tsx
- src/pages/__tests__/TeachersOtherCities.test.tsx
- src/modules/teachers-directory/teachers.css
- src/modules/teachers-directory/teachersList.ts
- src/modules/areas/shared/RoleProfilePage.tsx

## What to build
1. BLOCKER. src/pages/Teachers.tsx ~line 77: `requestedQuery.isError` counts as failed even when the city name is already loaded. A stale refetch on window focus that fails unmounts the "Tell us" form and loses typed text. Use `requestedQuery.isError && requestedQuery.data === undefined` (null is a valid answer). Test: open /city/madrid-es/teachers, type a name, force the refetch to fail, WAIT for the re-render, assert the form and typed name are still there. Run the test against the unfixed line first.
2. teachers.css ~131-133: `#sopen` and `#swipe` match nothing, so the clear-search x is 11px wide (not 44) and the magnifier loses its 17px left padding. Use the real buttons (`button:first-child` / `button:last-child`, scoped as the rest of the file).
3. Stale list: invalidate the `teachers-directory-list` query after the save in RoleProfilePage.tsx (~line 146), so a teacher who adds styles sees them; and do not keep as fresh a list whose styles read failed or timed out. Test both.
4. Teachers.tsx ~line 89: if the cities read fails the city sheet opens empty. Fall back to `[DEFAULT_TEACHERS_CITY]`.

## Do NOT touch
Everything else. No DB, workflows, scripts, city.teachers.tsx, sitemap.tsx.

## Six situations
- Signed out: unchanged.
- No signal: item 1 (typed text kept), item 4 (London stays).
- Reload or Back: unchanged.
- Second save: n/a, no save changed.
- Account type: teacher save refreshes the list (item 3).
- Off or not loaded: items 1, 3, 4.

## Done when
1. The new tests fail on the old code and pass on the new.
2. Teachers tests, tsc and every CI step that applies are run; per-job table in the PR text updated in docs/handover/teachers-list.md.
3. One push; last commit subject ends with the [worker-done ...] marker.
