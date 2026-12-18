Branch: claude/teacher-other-cities-sort
Size: 4 files, 60 lines
Design: none, order change only (owner said "Build this: Smaller" 2026-12-18, plans/FEATURE-teacher-listing.md). Same card as today.
Brief-version: 2

# Website: asked-for-city first in the "Other cities" teacher group

Base: origin/main 9227a5471. The Other cities group is already live (switch VITE_ENABLE_TEACHER_OTHER_CITIES on). No new switch, no DB change.

## What main lacks
- changes: asked-for-city-first order in Other cities -- grep: city_slug: row.city_slug

## Files
src/modules/teachers-directory/otherCities.ts
src/pages/Teachers.tsx
src/pages/__tests__/TeachersOtherCities.test.tsx
tests/e2e-phone/fakeSupabase.mjs

## Do
- `src/modules/teachers-directory/otherCities.ts`: `mapOtherCityRow` also returns `city_slug: row.city_slug ?? null` (the RPC row type already has `city_slug`).
- `src/pages/Teachers.tsx`: add `city_slug?: string | null` to the `Teacher` type. In the `filteredOther` memo, after `applyFilters`, stable-sort so rows with `city_slug === wantedSlug` come first (wantedSlug is already in scope, lower-cased; do nothing when it is empty or London's). Rest keeps today's order (city A-Z, then name).
- `src/pages/__tests__/TeachersOtherCities.test.tsx`: one test: URL slug of an off city -> that city's teachers appear first, others keep order; one test: no slug match -> order unchanged.
- `tests/e2e-phone/fakeSupabase.mjs`: add 2-3 other-cities rows (different cities, with city_slug) to the fake RPC reply so the phone test sees the group.

## Not
No copy, CSS, count or heading change. Flag-off path untouched (zero requests). Do not sweep the switch (separate step).

## Done when
Unit tests pass; flag on at 390x844 with `/teachers/<offcity-slug>`: that city's teachers are first under "Other cities".
