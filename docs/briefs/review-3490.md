# Review: website PR 3490 teacher other-cities sort

Size: tiny (review only, no code change)
Design: none (no screen change beyond row order)

## Aim
Independent read-only review of PR 3490 (branch claude/teacher-other-cities-sort, head 03b7dd3d2ab5b4333a5309872fe57760b91cf73c). Do NOT change code. Write one file docs/review/3490-r1.md on branch claude/review-3490.

## What the PR should do
In the "Other cities" group on the teachers page, rows whose city_slug equals the asked-for city slug come first; then city A-Z, then name. Files: src/modules/teachers-directory/otherCities.ts (mapOtherCityRow keeps city_slug), src/pages/Teachers.tsx (order filteredOther), src/pages/__tests__/TeachersOtherCities.test.tsx, tests/e2e-phone/fakeSupabase.mjs. No new switch (VITE_ENABLE_TEACHER_OTHER_CITIES already exists and stays).

## Check
1. Diff origin/main...HEAD: sort is stable, never drops or duplicates a row, handles null/missing city_slug, handles no wantedSlug (order unchanged from before).
2. Tests actually fail without the change (read them).
3. Group still hidden when the flag is off; no other screen touched.
4. Every claim needs proof from current code or a run command.

## Report format
docs/review/3490-r1.md must contain exactly: "## Verdict: PASS" or "PASS WITH NITS" or "BLOCK", a line "Head: 03b7dd3d2ab5b4333a5309872fe57760b91cf73c", and "PR Verified" or "PR Not verified". Findings as short numbered list.
