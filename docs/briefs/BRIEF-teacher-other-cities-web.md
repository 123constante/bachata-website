Branch: claude/teacher-other-cities-web
Size: 6 files, 400 lines
Brief-version: 2
Design: https://claude.ai/artifact/JirGu1s1YNv7GGZivuNEed (section A, four phones: Many, Search, Error, Link to an off city; frozen mockup, copy exact)

# Teacher onboarding S1b: "Other cities" under London's teachers list (switch VITE_ENABLE_TEACHER_OTHER_CITIES, off)

Repo 123constante/bachata-website. One PR as the bot, stop after the push and report. Read `AGENTS.md`/`CLAUDE.md` and `docs/design/teachers-directory-city.md` first. Depends on the admin RPC `get_public_teachers_other_cities_v1` (brief BRIEF-teacher-other-cities-db, same feature): it is NOT in prod until the admin PR is applied, so build against the shape below and mock it in tests; the switch stays OFF so nothing calls it in prod before then.

## Goal
`/city/london-gb/teachers` (and `/teachers`) show London's list as today, then a section "Other cities": every teacher with a photo and teaching role whose city is switched off, each card showing their city. 33 teachers are hidden today. Owner decisions 2026-12-15 (do not re-open): London list first; off cities stay off everywhere else; no city is switched on; the cards link exactly like today's cards (`/teachers/:id`, whatever the teacher-detail switch does today: add no new rule).

## What main lacks
- the other-cities read and section -- grep: VITE_ENABLE_TEACHER_OTHER_CITIES

## Inventory (first step)
Before building, write `docs/handover/teacher-other-cities-INVENTORY.md`: every state of `src/pages/Teachers.tsx` that renders list content (loading, load error, empty city, filters match nothing, cards, off-city note, switcher) and what the Other cities section does in it, file:line cited, GAPs listed; also every place a teachers list is built (`src/pages/Teachers.tsx`, `app/lib/peopleListRows.trade.ts`, `src/modules/organiser/dates/teacherList.ts`) and whether you change it (the organiser picker `teacherList.ts` must NOT change). End with a coverage count (states handled / states found).

## Do
1. Switch: `isTeacherOtherCitiesOn()` = `import.meta.env.VITE_ENABLE_TEACHER_OTHER_CITIES === 'true'` in a new file `src/modules/teachers-directory/otherCities.ts`. Add the name to `.env.example`. Switch OFF = the page, the server list and every query are exactly what main does today (no extra request).
2. Read: a react-query in `src/pages/Teachers.tsx`, only when the switch is on and the view shows London's list (London slug, or an inactive/unknown slug that falls back to London). `supabase.rpc('get_public_teachers_other_cities_v1', { p_limit: 200, p_offset: 0 })`; rows have the same columns as `get_public_teachers_list_v1` plus `city_slug`. Map to the same `Teacher` shape (city already shown on the card). Add the function to `src/integrations/supabase/types.ts` by hand in the style of its neighbours.
3. UI as in the mockup: small section heading "London" above the first list and "Other cities" above the second (11px uppercase muted, as `.sec`), only when the other-cities list has rows after filtering; hidden when empty. Cards are the SAME card with the city line. Order is the RPC order (city, then name).
4. Filters: Name search and Style filter apply to BOTH lists. If London has no match but Other cities does: the soft note `No teachers match "<term>" in London.` in London's place, matches below. Both empty = today's "No teachers match your filters." with Clear filters.
5. Error: if only the other-cities read fails, London stays and the section shows `Could not load teachers in other cities.` with a `Try again` link that refetches only that read. Loading: no section until it settles (no jump above London).
6. Off-city URL (`/city/madrid-es/teachers`, inactive slug), switch on: replace today's note "No teachers listed in Madrid yet. Know one? ..." with the one line `Madrid is not switched on yet. Teachers there are listed below London's.` (name = the requested city's name as the current note derives it); keep HTTP 404, noindex, `Tell us` and `See another city` as today; the section lists ALL other-city teachers. Switch off: old note stays.
7. Server list: `app/lib/peopleListRows.trade.ts` + `app/routes/list.teachers.tsx` render the pre-hydration list. Heading stays "Bachata teachers in London"; with the switch on, add the other-city rows below London's (second RPC call in the loader; failure = London only, never throws). `app/components/ServerPeopleList.tsx` gets an optional second group headed "Other cities".
8. Sitemap, SEO titles, canonicals: unchanged.

## Proof required in the PR
vitest: switch off = no call to the new RPC and identical render; on = both sections, order, city on cards, hidden when empty, search filters both, London-empty note, other-cities error keeps London, retry refetches only it, off-city URL line + 404 kept, server list second group, second-call failure returns London rows. Attach 390x844 screenshots of the four mockup phones from a flag-on local preview with the RPC mocked.

## Files
`src/pages/Teachers.tsx`, `src/modules/teachers-directory/otherCities.ts` (new), `app/lib/peopleListRows.trade.ts`, `app/components/ServerPeopleList.tsx`, `src/pages/__tests__/TeachersOtherCities.test.tsx` (new), `docs/handover/teacher-other-cities-INVENTORY.md` (new). Also `.env.example`, `app/routes/list.teachers.tsx` and `src/integrations/supabase/types.ts` (one small change each). Do not touch any other file.

## Done when
- Everything above holds; `npx vitest run` passes for the files you touched; `npx tsc --noEmit` has 0 errors. Push once. Never merge, approve or apply. Stop after the push and report. Final commit subject ends with [worker-done <ticket>].
