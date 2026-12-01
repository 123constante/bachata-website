# Brief: venue add button at the top, slice 1 of 2 (flag off)

Size: 4 files, about 220 lines.
SLICE 1 ONLY: the flag, the shared AddVenueButton, the new-event sheet, its tests. Do NOT touch WhereSheet.tsx, EveryBody.tsx or NightCard.tsx: slice 2 (a second worker on this same branch) does the edit sheet. Open the PR as draft; slice 2 adds to it.

Repo: 123constante/bachata-website. Worker branch: claude/venue-add-top. One PR into main.
Model: sonnet (UI only in this slice; the save path is slice 2).
Owner said "build this" on 2026-12-01 for the mockup https://claude.ai/artifact/CSAC4GuELJG9P78jbbqG1w (5 phone boards).

READ THIS BRIEF WITH GIT, NEVER `gh api`: `git fetch origin brief/venue-add-top && git show FETCH_HEAD:docs/briefs/venue-add-top.md`.
The Website repo's settings put `gh api` behind a permission prompt that nobody answers.

## Step 0: inventory first (before any code)
Write `docs/briefs/venue-add-top-INVENTORY.md` on the branch. List every state and control of the new-event VenueSheet on main today, with file:line:
- loading, error, empty list, matches, no match, save in flight;
- the add button, the list rows, Skip for now, the Help link.
Mark what each becomes with the flag on (from this brief). List any GAP the brief misses. End with a coverage count, e.g. "9 of 9 states covered". This doc does not count toward the file limit.

## Why
Venue add went live on 2026-11-28 (VITE_ENABLE_VENUE_ADD=true). Since then 0 venues have been added.
- New event "Where is it?" sheet: the add button sits under a long list (up to VENUE_ROWS_MAX rows), so on a phone it is below the fold.
- Edit event "Where" sheet (v2 WhereSheet): there is only a disabled "Adding venues: coming soon" row.

## Switch
- New flag `venueAddTop` in `src/lib/featureFlags.ts`, `import.meta.env.VITE_ENABLE_VENUE_ADD_TOP === 'true'`.
  Default OFF. Add a comment in the house style. Copy the existing `venueAdd` entry: it has the comment, plus a live-read function `VENUE_ADD_ENABLED()` in `src/lib/formatVenueAddress.ts` so tests can `vi.stubEnv`.
- Do the same here: export one live-read helper, e.g. `venueAddTopEnabled = () => import.meta.env.VITE_ENABLE_VENUE_ADD_TOP === 'true'`, and use it in the components.
- New behaviour = `venueAddEnabled() && venueAddTopEnabled()`.
- Flag OFF (either flag): both sheets render EXACTLY as on main today. Prove it with a test.

## The button (one shared component, used by both sheets)
- Export `AddVenueButton` (and its copy) from ONE place, e.g. next to `VenueAddSheet` in `src/modules/organiser/shared/`.
- The two sheets must never hold two copies of the words or style.
- Look: white background, 2px solid #C2410C border, text #C2410C, font-weight 700, 15px, min-height 48px (explicit px: the site's html font-size is about 13.5px on phones), border-radius 10px, full width.
  - Inline style is fine because the two sheets use different CSS systems (p3 `.p3-btn` vs v2 `.btn`).
  - Use `&rsquo;`/`…` escapes, not raw Unicode punctuation.
- Words:
  - When the search box is empty, OR the search has matches: `+ Add a new venue`.
  - When the search is non-empty and has NO match: `+ Add <typed text trimmed>` (e.g. `+ Add Salsa Bar Leeds`).
  - While a previous venue save is in flight (`venueSaveInFlight` via `useSyncExternalStore`, as `sheets.tsx` does today): disabled, `Saving your last venue…`.
- Tap opens the existing `VenueAddSheet` with `initialQuery` = the trimmed search text.

## New event: `src/modules/organiser/p3/new/sheets.tsx` `VenueSheet` (flag on)
1. Put the AddVenueButton straight under the search input, above the list/state card.
   - Show it whenever the venues are not loading (the list, no-match and error states).
   - Remove the old bottom `{addOn && shown.length > 0 && addBtn}` and the button inside the no-match card.
   - Keep `data-testid="p3-new-venue-add"` on the button.
2. No match with a typed term: replace the no-match StateCard with ONE line: `No venue called <b>{term}</b>.` (`data-testid="p3-new-venue-none"`).
   - Drop the body text and the Open Help link from that state.
   - The empty-term "No venues listed" case may keep today's card.
3. Keep "Skip for now" and its note as they are.

## Tests (vitest, table-driven)
- New-event VenueSheet x flag {off, on} x {empty search, search with matches, search with no match, venues error, save in flight}: button presence, place (before the list in DOM order), words, disabled state.
- Flag off: the old behaviour exactly (bottom button after matches, button inside the no-match card).
- Keep `src/modules/organiser/p3/new/__tests__/venueSheetSaving.test.tsx` green; update it only where it asserts the old place with the new flag on.
- A unit test for AddVenueButton words: empty, matches, no match (trimmed), in flight.

## Size
4 files: src/lib/featureFlags.ts, src/modules/organiser/shared/AddVenueButton.tsx (new), src/modules/organiser/p3/new/sheets.tsx, one test file (plus the existing test only if it must change).

## Done means
- `npm run test:unit` for the touched folders, `npx tsc --noEmit`, and `npm run lint` all green.
- PR body from the template, with "Verified on real data": venue list shapes (~100+ venues, names with apostrophes, null city).
- Flag stays OFF. Do not set any Vercel env.
- Do not edit the calendar density-exempt files, migrations, or `src/components/ui/dialog.tsx`.
- Push early and often.
