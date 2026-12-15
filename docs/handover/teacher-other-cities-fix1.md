# Handover: teacher Other cities, fix1 (review items on PR #3260)

Ticket dt_1b6d453bb6c5. Branch claude/teacher-other-cities-web. Switch VITE_ENABLE_TEACHER_OTHER_CITIES stays OFF.
Inventory: `docs/handover/teacher-other-cities-fix1-INVENTORY.md`.

## Done
1. Error: red note box (`bg-destructive/10 text-destructive`, as mockup `.note.bad`), `Could not load teachers in other cities.` then `Try again` on its own underlined line; retry refetches only the other-cities read.
2. London no match: LONDON heading, soft tinted note (`bg-primary/10`, mockup `.note.soft`) `No teachers match "<term>" in London.`, then OTHER CITIES heading + matches.
3. London heading shown while the read is pending, has rows, or failed (no pop-in). Hidden when the read returns no rows (mockup: section hidden).
4. `app/routes/list.teachers.tsx`: the two SSR reads run with `Promise.all` (the other-cities read never throws).
6. Unknown slug keeps the old note (only an inactive, real city gets "listed below London's").
8. Switch registered as `flags.teacherOtherCities` (getter, read at call time); `isTeacherOtherCitiesOn()` reads it.
9. `types.ts`: `get_public_teachers_other_cities_v1` moved after `get_public_teachers_list_v1`.
7. Test "a non-London active city never reads other cities" now uses an active Paris and asserts 0 calls. New tests: unknown slug, pending heading; error and no-match tests assert the box styles. 4 of these fail on 55790d5, all 14 pass now.

## Left (not changed, per brief)
- Review item 5: `city.teachers.tsx` (SSR route for /city/:slug/teachers) shows the Other cities group on an active non-London city. Client page does not. Needs its own brief.

## Next
- Owner phone check with the switch on in a preview, then switch on.
