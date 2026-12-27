# Venue link fill (P795): website job

Brief-version: 2

## What main lacks
- changes: the add-venue card shows one row per detail, with blanks marked -- grep: Not found
- changes: a link lookup keeps the street, postcode and city the server sends -- grep: postcodes

## Files
- src/modules/organiser/shared/VenueAddSheet.tsx
- src/modules/organiser/shared/venueAdd.ts
- src/modules/organiser/shared/venueAddMatch.css
- src/modules/organiser/p3/v2/VenueFind.tsx
- src/modules/organiser/p3/v2/venueFind.css
- src/components/venue/VenueDirectionsCard.tsx
- the venue unit tests that cover these files

Repo `123constante/bachata-website`. Branch `claude/venue-link-fill-draw`, which ALREADY EXISTS with the drawn screens in commit 4bc8a2a90. Fetch it and build on it. Merge `origin/main` into it (it is a few commits behind). One PR.

## Why
A pasted Google Maps link fills only the venue name and map pin. The owner approved the drawn screens ("build this", 2026-12-27). The screens are frozen: do not change layout, wording or CSS beyond the two fixes below.

## Server side
A separate admin job (branch `claude/venue-link-fill-lookup` in bachata-admin) releases first. It adds: `mode: "link"` returns `place.street`, `place.postcode`, `place.city` when the share text has them; `mode: "details"` returns `details.postcodes` (up to 10 strings, nearest first). Missing keys stay absent. Check that the drawn parsing in `venueAdd.ts` reads exactly these names, and fix the parsing if not. OpenStreetMap name matching was DROPPED: those values never arrive, so their rows show as missing. Do not add it.

## Work
1. Fix: the postcode route stays on the form when a name is typed. Today one typed letter turns it into "Is this it?" (VenueAddSheet.tsx near line 238).
2. Fix: a bad website says "That website doesn't look right" on the card row and the form row, not only in the panel (near lines 317 and 406). It is not saved; save still goes through.
3. About 69 venue unit tests fail after the redraw. Update them to the approved screens. Never delete or loosen an assertion to get green; if behaviour was lost in the redraw, fix the code and say so.
4. Add tests: a changed name does not keep the old match's street; a name-search address keeps sensible pin-drag behaviour; typed details survive close and reopen after a pin drag; a phone or website typed by the organiser is never overwritten by a lookup.

## Rules that stay true
- Blanks never block save; only name and pin are required.
- A value from the link or typed by the organiser is never overwritten.
- Draft keeps filled values and their marks across reload.
- Set-up flow shows street, postcode, city only; website and phone rows are hidden there.
- A failed save keeps every typed value.
- `prototype/` is not part of this PR. No new switch.
- HTML entities in JSX, never raw Unicode punctuation.

## What can go wrong (test each)
Old server function returns no new keys; lookup down or slow; save tapped while checking; phone with two numbers; website string that is not http or https; postcode typed after the pin was picked.

## Done
All unit tests pass, `npm run lint` passes, typecheck clean in touched files, walk at 390x844 with nothing spilling sideways at 320, PR body has "Verified" and "Not verified".

## Size
Size: 12 files, 900 lines

## Six situations (build and test each; the reviewer ticks each)
- Signed out: n/a because the sheet is in the organiser area only.
- No signal: "couldn't check", typing kept, a failed save says to check signal.
- Reload or Back: the draft restores filled and typed values.
- Second save: the existing nearby-venue check covers an uncertain save.
- Account type: a non-organiser gets "Only organisers can add a venue".
- Off or not loaded: old server function returns no new keys, screen shows the rows as missing.
