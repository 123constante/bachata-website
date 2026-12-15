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

## PR #3260 body to paste (not edited from this run: no gh allowed; both body checks exit 0 on it)

```markdown
## fix1: review items on Other cities (switch VITE_ENABLE_TEACHER_OTHER_CITIES stays OFF)
Red error box with Try again on its own line; London no-match = LONDON heading + soft note + OTHER CITIES; London heading shown while pending (no pop-in); unknown slug keeps the old note; switch read through `flags.teacherOtherCities`; SSR reads in `Promise.all`; types.ts alphabetical; non-London test now has an active Paris. Review item 5 (city.teachers.tsx) noted in handover only.

## Verified on real data
- Shapes surveyed: prod teachers page read live from prod (anon key) at 390x844 with the switch on: 84 cards, London plus other-city teachers; search "Cornel" matches only an other-city teacher (London no-match state); other-cities read forced to 500 for the error state.
- Checks run: npx vitest run TeachersOtherCities.test.tsx 14/14 (4 new/changed tests fail on 55790d5); npx tsc --noEmit -p . 0 errors; check:mojibake clean; npm run lint: 6 links red, all in files this PR does not touch (rpc-typing allowlist, architecture legacy fields, journey-grid, onboarding-write-doors, no-social-word, wallclock-brand), same on main.
- NOT verified: switch-off byte-for-byte in a browser (covered by the unit test only); Vercel preview URL not read (no gh/Vercel token); e2e gate not run locally.
## Phone QA
- Sizes checked: 390x844 (dev server on prod data, switch on); no horizontal scroll (scrollWidth 390).
- Walked: normal list (LONDON heading, cards, OTHER CITIES), London no-match (heading, soft note, OTHER CITIES, match), error (red box, Try again 44px tall underlined on its own line). Differences from mockup: the site's dark theme colours, and the larger existing card design.
- Not verified: owner phone; pending state seen only in a unit test.
```

tsc run on 6c4f66a (code unchanged since): 0 errors in branch files.
Screenshots (390x844, switch on) were taken in the worker session only (brief limits files to the named ones): error, London no-match, normal list; all match mockup section A apart from the site's dark theme and card design.
