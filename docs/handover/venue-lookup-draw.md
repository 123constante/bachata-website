# Venue lookup drawing: handover (round 2)

Brief: `docs/briefs/venue-lookup-draw-r2.md` (branch `brief/venue-lookup-draw`). Ticket `dt_ee2b3bf40f3b`. PR #3819 (opened by the bot).
A drawing with made-up data for the owner to approve. Nothing saves, and the app never passes the drawing's props.

## See it
- Pictures: `prototype/venue-lookup/shots/`. `<case>.jpg` is 390x844, `-more` the lower half, `-320` is 320x640, `-kb` the keyboard open (390x500).
- Live: `npx vite -c prototype/venue-lookup/vite.config.mjs`, then `?case=<name>`; the index lists every case.
- Check again: `node prototype/venue-lookup/walk.mjs --push-down` (about 75 seconds; add case names to run only those).
- Every case, with what changed: `prototype/venue-lookup/INVENTORY.md`.

## Result
- Cases drawn: 38 of 38 (24 from round 1, 14 new). Keyboard cases passing: 17 of 17, each at 390x500 and again with a full-height page whose visual viewport is 500 tall (how an iPhone reports its keyboard).
- The keyboard check was made to fail on purpose first: input at 475-525 and button at 632-684 in a room of 0-500.
- 390 and 320 wide: 0 sideways spill, 0 cut text, 0 page errors.
- Compared with `live-isit` by reading the browser's own values (font, colour, padding, corner, gap; row, pill, map and button height) on ten S2, S3 and S5 cases: no difference in the shared parts.

## What changed
- The long form (`VenueFactsForm`) is deleted. `VenueFactsCard` in `VenueEditSheet.tsx` draws S2, S3 and S5 with the live card's classes; no inputs on the card.
- A row opens a small box with one field and `Done`. It uses the same keyboard hook as `FieldSheet.tsx`. The find box does too.
- S1 results use the live `.vf-ways` rows; S4 is the live nearby block; S6 lines use the block's own small text, and a missing photo is hidden.

## First screen of S2 "all found" at 390x844
Title, map and rows show; the save button is 139px below. The live card with 5 rows already fills 709 of the 743px a sheet may use, and this one adds 4 rows and 2 captions. Hiding the map (134px with its gap) would nearly close it: an owner choice, not made here.

## For the owner to check
- "Could not check" sits above the map, not under the rows as today, so it is seen without scrolling.
- The wheelchair row is labelled `Step-free` (`Yes`, `Some steps`, `Stairs only`): "Wheelchair" is wider than the live label column. Its box is titled "Wheelchair access".
- The live link "Change or add details" opened the long form, so here it is "Change the name".
- S4 says "No, it is a different place" (round 1's words); the live card says "it's".

## Six situations
- Signed out: as round 1; finding and editing stay behind the existing sign-in gate (not drawn).
- No signal: "Could not check" with "Try again" on the card and in the find box; typed values kept.
- Reload or back: Close or `Done` on a small box returns to the card with what was typed. A page reload is not drawn.
- Second save: the save button and the rows are off while saving (`s5-saving`).
- Account type: only the creator sees "Fix venue details" (`s5-button`, `s5-not-creator`).
- Off or not loaded: a missing fact is hidden for dancers (`s6-none`, `s7-none`) and shows `Add` for the organiser.

## Not verified
- A real phone: the keyboard is simulated in Chromium, not tested in iOS Safari.
- Map pictures: the walk blocks the network, so the map shows as a plain box with its pin (the live card's picture too).
- `VenueDirectionsCard.tsx` and `VenueEntity.tsx` needed no change (S7 is today's page).

## Checks
- tsc run on b97accc: 0 errors in branch files (`tsconfig.app.json`, and the prototype folder with the same settings; plain `tsc -p .` checks no files).
- knip, mojibake, dancer-area isolation: pass. eslint: no new errors.
- Unit tests: 45512 pass, 17 fail in 5 files (`integrityCouldNotRun` and four `*.contract` files). The same 17 fail on main in this sandbox (no Supabase key, global TypeScript).

## PR #3819 description: needs pasting
`gh pr edit` is refused in this cloud session. This text passes both body checks:

````markdown
Venue lookup drawing, round 2. Made-up data only: the app never passes the drawing's props, so nothing changes for users. Brief: `docs/briefs/venue-lookup-draw-r2.md`. Details: `docs/handover/venue-lookup-draw.md`.

- The long form is gone. "Is this it?", "Type it in" and "Fix venue details" now use the live card's rows.
- Tapping a row opens a small box with one field and `Done`, kept above the phone keyboard with the hook `FieldSheet.tsx` uses.
- Pictures of all 38 cases, and 17 more with the keyboard open, are in `prototype/venue-lookup/shots/`.

## Verified on real data
- Shapes surveyed: none in production; this is a drawing on made-up venues (all facts, some blank, none, could not check, shared venue, long name)
- Checks run: `walk.mjs` 38 of 38 cases and 17 of 17 keyboard cases; tsc, knip, mojibake and dancer-area isolation pass; unit tests 45512 pass, 17 fail in 5 files that fail the same way on main in this sandbox (no Supabase key, global TypeScript)
- NOT verified: real venue data, saving, map pictures (the walk blocks the network)
## Phone QA
- Sizes checked: 390x844, 320x640, and 390x500 with the keyboard open
- Walked: every case in `prototype/venue-lookup/INVENTORY.md`, in Chromium with made-up data
- Not verified: a real iPhone keyboard in Safari
````
