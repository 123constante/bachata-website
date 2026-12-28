# Venue page: dancers see every saved venue fact (live build)

Brief-version: 2
Branch: claude/venue-public-draw
Fix-of: #3829
Size: 14 files, 700 lines
Turn the approved venue page drawing into the live page. The drawing is already on this branch: `docs/handover/venue-public-draw.md`, `prototype/venue-lookup/shots/public-venue-*`.

## Owner decision (2026-12-28, "build this", venue page only)
"The information has to go into the venue page." EVENT PAGE = NO CHANGE AT ALL. Custom typed tags stay hidden (list tags only).

## What main lacks
- Every station, the "Getting here" note, wheelchair words, hours always and every video on the venue page -- grep: venueStations

## Do
1. Drop ALL event-page parts of the drawing: every file under `src/modules/event-page/` goes back to what main has. Delete `src/components/venue/VenueFactsTile.tsx`, the event cases and pictures in `prototype/venue-lookup/`, and anything only they used. The diff of that folder against main must be empty.
2. Drop custom-tag drawing (`showCustom`) and its case. `VenueFacilitiesCard` shows list tags only, as on main.
3. Make the venue page facts live: remove the `everyFact` prop and its off branches. Every station (nearest first), "Getting here" note, wheelchair words (yes = Step-free, limited = Some steps, no = Stairs only, unknown or not sent = nothing) with the access note, opening hours always, every video, no made-up photo labels on placeholders (P813).
4. The database sends `wheelchair` from a separate admin migration that may land after this. A missing field must show nothing and never crash.
5. Keep first-load size budgets. Keep the screen files presentational; do not rewrite the drawn layout.
6. Update tests and `walk.mjs` cases to the venue page only; screenshots again at 390x844 and 320 wide.
7. Write the new PR description at the end of `docs/handover/venue-public-draw.md` (with "Verified on real data" and "Phone QA" blocks in the repo's PR template form). The lead pastes it.

## Prototype checklist
- [ ] every station, nearest first
- [ ] Getting here note
- [ ] wheelchair words and access note
- [ ] opening hours always
- [ ] every video plays on tap
- [ ] no made-up photo labels

End the handover with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Six situations (report one line each)
- Signed out: public page; same view.
- No signal: the page's existing error state; nothing new.
- Reload or back: read-only page; nothing to lose.
- Second save: nothing saves.
- Account type: same view for everyone.
- Off or not loaded: a missing fact is hidden.

## Checks
- Tests for: station order (2+ and none), wheelchair words incl. unknown and missing, several videos, no photos. New tests fail on the unfixed code.
- Before the last push: typecheck (include test files), lint chain, build, unit tests, `check:images` with AUDIT_STRICT=1.
- Last commit message ends with `[worker-done <ticket>]`.

## Files
- src/pages/VenueEntity.tsx
- src/components/venue/VenueDirectionsCard.tsx
- src/components/venue/VenueFacilitiesCard.tsx
- src/components/venue/VenueHeroMosaic.tsx
- src/components/venue/VenueGoodToKnow.tsx
- src/components/venue/venueStations.ts (new)
- src/modules/event-page (restore only)
- prototype/venue-lookup
- docs/handover/venue-public-draw.md (new)
