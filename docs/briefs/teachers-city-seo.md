# Brief: WEBSITE: teachers city titles and sitemap
Brief-version: 2
Branch: claude/teachers-city-seo
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, about 120 lines plus tests
Design: none (db/docs/ci) -- page titles and sitemap only, nothing a visitor sees on screen changes

Read this brief with git fetch + git show. Never run `gh api` (it hangs on a permission prompt).

## Inventory first
No screen changes, so no INVENTORY.md is needed: coverage is the two facts under "What main lacks".

## Goal
Each switched-on city's teachers page has its own title in Google, and the sitemap lists teacher pages.

## What main lacks
- Each switched-on city gets its own title, heading and index -- grep: cityTeachersMeta
- Sitemap takes teacher page links from the public list reads -- grep: teacherListSitemapPaths

## Files
- app/routes/city.teachers.tsx
- app/routes/sitemap.tsx
- src/modules/teachers-directory/teachersCity.ts

## What to build
1. `/city/<slug>/teachers` for a switched-on city (`cities.is_active`): title "Bachata Teachers in <City>", description "See who teaches bachata in <City>, and pick yours.", self canonical, indexed. City name comes from the `cities` table through a loader in city.teachers.tsx (wrap the list.teachers loader; do not edit list.teachers.tsx). Put the meta builder `cityTeachersMeta` in teachersCity.ts. Any page heading that the server renders for that city names that city.
2. A slug that is not a switched-on city stays noindex with a self canonical. If the city read fails, keep today's behaviour (London indexed, others noindex); never noindex London.
3. Sitemap: teacher links `/teachers/<slug or id>` come from `get_public_teachers_list_v1(slug,200,0)` for every switched-on city plus `get_public_teachers_other_cities_v1(200,0)` (`entity_id`), de-duplicated, via `teacherListSitemapPaths`. `teacher_profiles` has 0 rows, so today none are listed. Teacher pages are ON (flag teacherDetail). Include only ids whose teacher route (app/routes/teachers.tsx, get_public_teacher_detail_v1) would not be noindex. A failed list read omits teacher links and never breaks the sitemap. Fix the stale comments that say the flag is off.

## Do NOT touch
list.teachers.tsx, src/pages/Teachers.tsx, EventCalendar.tsx, calendar files, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (tests excepted).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same output; both routes are public.
- No signal: city read or list read fails on the server: fallback in step 2 and 3, tested.
- Reload or Back: n/a because server meta and XML only.
- Second save: n/a because nothing is saved.
- Account type: n/a because no account is read.
- Off or not loaded: teacherDetail flag off means no teacher links, tested.

## Done when
Tests cover: switched-on non-London city indexed with its own title; unknown slug noindex; city read failure; sitemap teacher links present, de-duplicated, and omitted on failure. One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:); every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
