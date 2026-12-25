Brief-version: 2
Branch: feat/organiser-look
Size: 6 files, 300 lines

# Organiser one look, review fix 1 (PR #3666, open on this branch)

Independent review of head 3b14af67a blocked the PR. Read `docs/review/3666-r1.md` on branch
`claude/review-3666-r1`. Push the fix to feat/organiser-look; the PR already exists.

## What main lacks
- extends: festival event-wide edits save to the event -- src/modules/organiser/p3/v2/NightBody.tsx
- extends: the one event screen offers its event links for every format -- src/modules/organiser/p3/v2/EveryBody.tsx
- extends: the venue search respects the venue-add switch -- src/modules/organiser/p3/v2/VenueFind.tsx

## What to build
1. Blocker. A festival (`format === 'festival'`) now opens in the new editor. Its public page
   (`get_public_festival_detail_v2`) reads description, poster and gallery from the series
   (`event_series_p5`), never from a night override. In `NightBody.tsx`, `saveAbout`, `saveFlyer`/`saveBoth`
   and `saveGallery` (and their "Back to usual" paths) must write the series for a festival, as main's
   Details screen did. Change only what festivals do; weekly and one-off behave as before. Words on those
   sheets must not promise "this night only" for a festival.
   First check the same question for `format === 'course'`: find what the public course page reads, and fix
   it the same way only if it also ignores the override. Say in the report which it was.
2. Links. On main, festivals and courses got the old screen, which linked to Details, Prices, History and
   All dates. In the new editor those links are drawn only on the "Every <day>" tab, which only a weekly
   event honours. Make each of those four pages reachable from the event screen for one-off, course and
   festival events, using the existing `EventLinks` rows and existing styles. Do not show a link that leads
   to a redirect loop or a page that does not apply to the format.
3. `VenueFind.tsx` always offers "add a venue"; main's sheet checked `venueAddEnabled`
   (`src/modules/organiser/shared/venueAdd.ts`). Check it again.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because these screens sit behind the existing sign-in gate, which does not change.
- No signal: a festival save that fails shows the existing "not saved" message and keeps the typed text.
- Reload or Back: after reload the festival sheet shows the saved series value, not an old night override.
- Second save: a second festival save uses the new series version and is not refused; a double tap saves once.
- Account type: only an organiser of the event reaches these screens; a festival's own series keeps the old screen.
- Off or not loaded: with venue add off, the search offers no "add a venue"; no save before the event has loaded.

## Tests
- A festival save of About, flyer and gallery each contains a series step and no override-only save. Each
  test must fail without the fix.
- A one-off, course and festival event screen each render the links.
- Before the last push run: `npm run typecheck`, the touched tests, `npm run lint` on touched files, and the
  checks CI runs most (knip, check:lazy-route-css).

## Files
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/VenueFind.tsx
- src/modules/organiser/p3/v2/editorModel.ts
- src/modules/organiser/p3/v2/__tests__/

A `*Screen*.tsx` or other drawn file may change only by small additions. No `!important`. Write
`docs/handover/organiser-one-look-fix1.md` (short), then stop after the push and report. Never merge,
approve or apply.
