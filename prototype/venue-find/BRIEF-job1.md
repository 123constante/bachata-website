Brief-version: 2
Branch: feat/organiser-look
Size: 20 files, 4000 lines

# Organiser one look, job 1 of 3: shared styles, words, create and event-editor screens

The owner approved the drawing in `prototype/venue-find/` ("build this", 2026-12-25). The drawn files ARE the
app: move each into its real path. Never rewrite a drawn screen and never build from the screenshots.

## Read first
- `prototype/venue-find/vite.config.ts`: `SWAPS` maps each drawn file to the real file it replaces.
  `main.tsx` shows which drawn files are imported directly (for example `EditorV2.tsx`).
- `prototype/venue-find/words.ts`: wording changes the drawing applies at build time.
- `prototype/venue-find/spec/page/`: one PNG and one JSON (exact CSS, sizes, text) per case. Open only the
  case you are porting.
- `fake.ts`, `batch2.tsx`, `look.tsx`, `main.tsx`, `Fixture.tsx`, `clock.ts` are mockup-only. Never move them into `src/`.

## What main lacks
- extends: one shared "one look" style for organiser screens in the real style files -- grep: oneLook.css
- extends: the create and event-editor screens use the drawn layout (blocks, dashed add box, chips, bottom bar) -- src/modules/organiser/p3/v2/EveryBody.tsx
- extends: every place picker opens the "Find it by" venue search and the word is "Venue" -- src/modules/organiser/p3/v2/VenueFind.tsx

## What to build
1. Shared styles first, one commit. Move `onelook.css`, `look.css`, `pills.css` and `week.css` into
   `src/modules/organiser/p3/theme/` (`oneLook.css`, `week.css`). `week.css` must load AFTER `oneLook.css` and
   `p3/door/r4door.css` on every screen. No `!important`. Do not add weight to rules to win ties.
2. All `words.ts` entries, one commit. Update the tests that assert the old words. "Places" meaning capacity stays.
3. Port the screens in `## Files`, one commit per screen group. Keep real behaviour, data calls and test ids.
   Keep the drawn lines as they are: only fix import paths. A script refuses the PR if a `*Screen*.tsx` file
   rewrites its drawn file (at most 2% of drawn lines changed, 15% added).
4. If a `*Screen*.tsx` file you heavily changed imports supabase or react-query, move those hooks into a sibling
   non-Screen file. The drawn markup stays.
5. New event keeps "Skip for now". Add date opens the same venue search.
6. Do not touch raffle screens, public pages or admin screens. Jobs 2 and 3 port events, tickets, door, home,
   team, account and onboarding screens.
7. Push `feat/organiser-look` after each commit. Do not open a PR, merge or deploy.

## Rules
- Always light, also with the phone set to dark. Dark main button, no orange filled button. Orange words stay.
  Red text for Cancel and Delete.
- Typed input is never lost on an error, Close or Back.
- Nothing spills sideways at 320 wide.
- Save code and request payloads stay the same. Run the tests for every save you move, before and after.
- Before the last push: type-check, lint, unit tests, `vite build`. `p3Theme.contrast.test.ts` must pass.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: AuthGuard still sends the person to sign-in; routes unchanged.
- No signal: the one standard error design; typed input stays in the box.
- Reload or Back: same place as today; typed text comes back only where it does today (useKeptEdit).
- Second save: save code unchanged; adding the same venue twice behaves as on main.
- Account type: viewer and door helper see and can do the same as today.
- Off or not loaded: loading and unloaded states show what main shows today, in the new style.

## Prototype checklist
- [ ] Details screen: venue row opens "Find it by"; title, blocks and bottom bar as drawn
- [ ] Edit night: Venue chip opens the same search
- [ ] New event: kind, name and date, venue (with "Skip for now"), sheets
- [ ] Add date: form, venue search, "Filled in like your usual event"
- [ ] Recurring, one-off, course and festival event screens are the same screen with extras only
- [ ] All dates, History, cancelled night and date sheet as drawn

End your report with a tap table (button | destination | prototype/OLD). Any OLD row means not done.

## Files
- src/modules/organiser/p3/theme/oneLook.css (new)
- src/modules/organiser/p3/theme/week.css (new)
- src/modules/organiser/p3/screens/DetailsScreen.tsx
- src/modules/organiser/p3/screens/DateSheet.tsx
- src/modules/organiser/p3/screens/AllDatesScreen.tsx
- src/modules/organiser/p3/screens/HistoryScreen.tsx
- src/modules/organiser/p3/r4/R4EditNight.tsx
- src/modules/organiser/p3/new/sheets.tsx
- src/modules/organiser/p3/new/CreateStepsV2.tsx
- src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
- src/modules/organiser/p3/v2/VenueFind.tsx
- src/modules/organiser/p3/v2/AddDateForm.tsx
- src/modules/organiser/p3/v2/EditorGate.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/EventShell.tsx
- src/modules/organiser/p3/v2/OneOffBody.tsx
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/NightCancelled.tsx
- src/modules/organiser/p3/sheets/WhoSheets.tsx
- src/modules/organiser/events/SeriesOrganisers.tsx
