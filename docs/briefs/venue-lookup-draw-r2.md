# Venue lookup drawing, round 2: live card style, and everything usable with the keyboard open

Brief-version: 2
Branch: claude/venue-lookup-draw
Fix-of: #3819
Size: 12 files, 900 lines
Design: https://claude.ai/artifact/LsHCmSCRSZz7HfPZqPggWP
Still a DRAWING with made-up data. Read `docs/briefs/venue-lookup-draw.md` for the screens, cases, words and rules; this file overrides it where they differ.

## What main lacks
- Keyboard-open pictures of the venue screens -- grep: prototype/venue-lookup
- Fix venue details drawn as live card rows -- grep: Fix venue details

## Inventory first
Before editing, list every case in `prototype/venue-lookup/` in `prototype/venue-lookup/INVENTORY.md` with: what changes, keyboard case yes/no. The report states coverage (N of N).

## What the owner rejected (both must be fixed)
1. "The keyboard covers it all."
2. "It doesn't look like the style we have for the rest. This looks like a different style."
Cause: the drawing replaced the live short card with one long form (`VenueFactsForm`, about 12 inputs). Delete that long form.

## Style: reuse the live card, add no new look
- Reference: the LIVE "Is this it?" card in `src/modules/organiser/shared/VenueAddSheet.tsx` with look `match`: `.vam-card` / `.vam-rows` / `.vam-row-d` rows (label, value, `Check` pill or `Add`, chevron), its row helper, its small panels with a `Done` button, its `.vam-main` button. Fonts, sizes, colours, spacing and radii come from `venueAddMatch.css` as it is.
- First, add case `live-isit`: the UNCHANGED live card (match look, made-up data). Every drawn venue screen is judged against that picture.
- S2 "Is this it?" = that card plus the new rows (photo, station with walk minutes, parking, wheelchair), grouped under `.vam-cap` captions as the live card does. No inputs on the card.
- S3 "Type it in" = the same card with every row `Add`; the name is required.
- S5 "Fix venue details" = the same card with a `Save` button. Locked rows (shared venue) have no chevron and no pill, with one short line saying why.
- S1 and S4 = the live finder style (`VenueFind.tsx` + `venueFind.css`, `.vf-*`) and the live nearby block. Use existing classes only.
- S6 and S7 = the existing event page and venue page rows and cards; no new card style.

## Keyboard
- Tapping a row opens a small box holding ONE field (station box: name, type, walk minutes; website box: website and phone, as live). The field is at the top of the box, `Done` directly under it, nothing else above the field except the title and one short line.
- The postcode pick chips sit inside the postcode box, under the input, above `Done`.
- The box must stay above the phone keyboard for real: position it against `window.visualViewport`, the same way `src/modules/organiser/edit-in-place/FieldSheet.tsx` does (reuse its hook, do not write a second one). Input font 16px or more (no iOS zoom).
- Every case that has a text input gets a `-kb` picture taken with the viewport at 390x500 (keyboard open), with that input focused. This includes the find box (name, postcode, link) and each small box.
- `walk.mjs` must FAIL a `-kb` case when the focused input or the box's main button is not fully inside the viewport, and print the numbers. Prove the check works: it must fail once on a case you deliberately push down, then pass.
- Chips, errors and result lists must not push the focused input out of view at 390x500.

## Before you finish
Open `live-isit` and each S2, S3, S5 picture yourself and compare: same row height, fonts, pills, buttons, padding. Anything that differs is a fault to fix, not to report.
First screen of the S2 "all found" card at 390x844: title, rows and the save button all visible if they fit; if not, say by how many pixels it misses and why.
Keep every screenshot under `prototype/venue-lookup/shots/`, commit them, and republish nothing (the planner publishes).

## Six situations (report one line each)
- Signed out: as round 1; finding and editing sit behind the existing sign-in gate.
- No signal: "Could not check" with "Try again" on the card; typed values kept.
- Reload or back: Back or Close from a small box returns to the card with what was typed.
- Second save: save button disabled while saving.
- Account type: only the creator sees "Fix venue details".
- Off or not loaded: a missing fact is hidden for dancers and shows "Add" for the organiser.

## Files
- src/modules/organiser/shared/VenueAddSheet.tsx
- src/modules/organiser/shared/venueAddMatch.css
- src/modules/organiser/shared/VenueEditSheet.tsx
- src/modules/organiser/p3/v2/VenueFind.tsx
- src/modules/organiser/p3/v2/venueFind.css
- src/modules/event-page/bento/blocks/VenueBlock.tsx
- src/components/venue/VenueDirectionsCard.tsx
- src/pages/VenueEntity.tsx
- prototype/venue-lookup/

## Report
Cases drawn (N of N), keyboard cases passing (N of N), spill and error results, head sha, anything not done and why.
