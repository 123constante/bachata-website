# Brief: WEBSITE: teachers list new screen
Brief-version: 2
Branch: claude/teachers-list
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 12 files, 1200 lines (660 of them already drawn on branch draw/teachers-list)
Design: branch draw/teachers-list (HEAD baa7aa143), src/modules/teachers-directory/TeachersScreen.tsx + teachers.css, mockup runner prototype/teachers-list/

Read this brief with git fetch + git show. Never run `gh api` (it hangs on a permission prompt).

## Inventory first
Start your branch from origin/draw/teachers-list and merge origin/main. The drawn screen IS the spec: before wiring, write docs/design/teachers-list/INVENTORY.md listing every prop and every state case in TeachersScreen.tsx / prototype/teachers-list/main.tsx with where the real value comes from (coverage: no prop or case left without a source). Do NOT rewrite the screen or its CSS; only the small additions named below. A rewrite is refused.

## Goal
The live /teachers page becomes the drawn screen, fed with real data. Owner said "Build this" 2026-12-24.

## What main lacks
- The new Teachers screen with Dance style list is not on the live page -- grep: TeachersScreen
- Teaching styles are read for the list so cards can be filtered -- grep: teacherListStyles

## Files
- src/pages/Teachers.tsx
- app/routes/teachers.tsx
- app/routes/list.teachers.tsx
- src/modules/teachers-directory/TeachersScreen.tsx
- src/modules/teachers-directory/teachers.css
- src/modules/teachers-directory/ (new loader / data files and tests)

## What to build
1. src/pages/Teachers.tsx renders TeachersScreen with real data; delete the old screen code and anything only it used. Gone on purpose: flags, city on each card, years, Group/Private, Instagram/website marks, the two big buttons, people chips row.
2. Data: cities with is_active (city sheet, "is this city on"); get_public_teachers_list_v1(slug,200,0) (A-Z, names already surname-hidden where asked, returns styles EMPTY); get_public_teachers_other_cities_v1(200,0) (cities switched off, sorted city then name).
3. Styles fix (`teacherListStyles`): read teacher_role_details (person_id, teaching_styles; public read is allowed, no DB change) joined list.entity_id = person_id. ONE loader reads list and styles together, waits about 2 seconds for styles then shows the list without them, sorts once and never reorders on screen. Clean spellings with tidyStyles from src/modules/areas/shared/teachingStyles.ts; styleOrder = STYLE_NAMES then off-list names (stored today: "Bachata", "Cha cha cha"); no stored name may be dropped. Styles read failure: list shows, Dance style button hidden, no error.
4. Order: teachers with styles first, then those with Instagram/website/languages, then the rest; inside each group a new order each day (UK date), stable within the day.
5. Every face (London list, Other cities, Questions) is a real link to the TEACHER page /teachers/<id>. A tap still counts as a profile view (listing:teachers, emitProfileView).
6. Back from a teacher page restores the same style, search and place in the list. Reload starts fresh. City change clears style and search.
7. Small additions allowed in the screen: style list uses src/components/ui/sheet.tsx (Escape, focus) with the drawn look; the restore-on-Back wiring; a "city not on" note "<City> is not switched on yet. Teachers there are listed below London's." when that city has teachers under Other cities (the Other cities strip is drawn there too).
8. "You? Join free" shows only signed out; "Add your styles" shows to everyone (signed out: sign-in first) and goes to the teacher details form (/account/t/details, confirm the route). "Tell us" keeps ListingRequestForm (section teachers_directory, teacherListingLink rule). Answer "I teach. How do I get listed?": "Sign in, open your teacher profile, add a photo and your city, and pick your styles."
9. Name search matches the name as shown, ignoring capitals AND accents. It searches this city and Other cities; the style pick filters this city only.
10. Head and server: headline "Find Teachers in <City>"; browser title "Bachata Teachers in <City>"; description "See who teaches bachata in <City>, and pick yours."; ItemList of the names shown with the same links as the faces; server list (list.teachers.tsx) links /teachers/<id>. Note: city.teachers.tsx and sitemap.tsx belong to another PR (claude/teachers-city-seo): do not edit them.
11. Dancers/DJs/Organisers strip: plain links; Organisers only if that directory is on (rule in PeopleChips peopleChipRows).

## Do NOT touch
app/routes/city.teachers.tsx, app/routes/sitemap.tsx, teachersCity.ts, the live /dancers page, EventCalendar.tsx, calendar files, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: full page, "You?" shown.
- No signal: "We could not load the teachers" + Try again; "Tell us" typed text is never lost.
- Reload or Back: Back restores style, search and place; reload starts fresh.
- Second save: only "Tell us" saves: existing send limit and busy button, unchanged.
- Account type: signed in hides "You?"; everything else the same for dancer, teacher, organiser.
- Off or not loaded: styles, Other cities or city list failing never blocks the London list; city not on or unknown shows note + London + "Tell us".

## Done when
1. At 390x844 the screen matches the drawing; nothing spills sideways at 320; no keyboard or bar covers the search box; Search never covers the Dance style button.
2. Tests: an off-list style is listed and filters; a failed or slow styles read still shows the list; accent search; Back restore; /city/madrid/teachers and /city/nowhere/teachers show a note and London, never blank.
3. Search with no match says so and one tap shows everyone. Reduced-motion phones see no turning city word.
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
