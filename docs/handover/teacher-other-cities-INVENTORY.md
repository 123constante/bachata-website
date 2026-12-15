# INVENTORY: teacher "Other cities" (S1b), src/pages/Teachers.tsx

States that render list content (file order in Teachers.tsx; switch = VITE_ENABLE_TEACHER_OTHER_CITIES):
1. Load error (cities or London read): `teachers-load-error`, Try again. Other cities: NOT shown (London read is the page's own failure).
2. Loading (cities/London): skeleton cards. Other cities: no section until settled.
3. Empty city (active, 0 teachers): note + See another city. Other cities: section shown below when it has rows.
4. Filters match nothing in London:
   - Other cities has matches: `No teachers match "<term>" in London.` then the matches (NEW).
   - Other cities pending: render nothing (no flash of the wrong message).
   - both empty (or read failed): today's "No teachers match your filters." + Clear filters; error line below on failure.
5. Cards: London heading + cards, then "Other cities" heading + cards (NEW, only with rows after filtering).
6. Off-city note (inactive/unknown slug): switch on = `<Name> is not switched on yet. Teachers there are listed below London's.` (unknown slug: "That city ..."); Tell us kept; 404/noindex untouched (catchallGate). Switch off = old note.
7. Switcher sheet: unchanged. Active non-London city: other-cities query disabled.
8. Other-cities read failure: London stays; `Could not load teachers in other cities.` + Try again refetching only that read (NEW).

Teacher lists built elsewhere:
- app/lib/peopleListRows.trade.ts: CHANGED (new loadOtherCityTeacherRows, second RPC call, never throws; off = []).
- app/components/ServerPeopleList.tsx + app/routes/list.teachers.tsx: CHANGED (optional "Other cities" group).
- src/modules/organiser/dates/teacherList.ts: NOT changed (organiser picker).

GAPs: the style filter's option list now includes other-city styles. Result count adds both lists.

Coverage: 8 of 8 states handled; 2 of 3 list builders changed on purpose, 1 left alone.
