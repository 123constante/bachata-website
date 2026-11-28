# Brief W4b-2: venue address shows its own country stripped (P182) + missing venue tests (P183) (Website)

Repo 123constante/bachata-website. Branch `feat/venue-add-display-tests` (from main). Owner said "build this" on mockup v2 (2026-11-28). Display changes only under `VITE_ENABLE_VENUE_ADD` (off). Flag off = today's screens exactly.

Read the brief with `git fetch origin brief/venue-add-w4b2 && git show FETCH_HEAD:docs/briefs/venue-add-w4b2.md`. NEVER run `gh api` (it stalls on a permission prompt here).

## P182: pass the venue's country to formatVenueAddress
`src/lib/formatVenueAddress.ts` strips a trailing country from the street line using a fixed list PLUS the `country` argument. The two callers do not pass it, so a venue whose address ends ", France" would show "France" in its line.
- `src/pages/VenueEntity.tsx:493` (flag-on branch): pass `country: venue.country` (the row already has it, see `fullAddress` just below).
- `src/modules/event-page/bento/blocks/VenueBlock.tsx:46` (flag-on branch): the event page `location` model (`src/modules/event-page/types.ts` ~line 290-325, built in `buildEventPageModel.ts` ~line 221 from `snapshot.locationDefault`) has no country. Check whether the snapshot RPC payload already carries the venue country (read `useEventPageQuery.ts` / the snapshot type; prod read-only shape check allowed). If it does: add `country: string | null` to the model, map it, pass it. If it does NOT: do not change the RPC (admin repo owns it); leave VenueBlock as is and say so in the PR under Not verified, naming the RPC.
- Tests: add cases to `src/lib/__tests__/formatVenueAddress.test.ts` for a country outside the fixed list (`'12 Rue X, France'`, country `'France'` -> no "France"), and a render test per changed caller with flag on showing the line without the country.

## P183: missing tests (no product change)
`src/modules/event-page/bento/blocks/VenueFeedbackSheet.tsx` ("Something wrong?" sheet):
- draft restore: type a message, close, reopen -> text is back (sessionStorage key `venue-feedback:<venueId>`); after a successful send the key is cleared.
- signed out: the "Sign in to tell us" prompt shows and its button gets focus (match what the component does today; if it does not focus, write the test for what it does and report it).
- `VenueEntity` with the flag OFF renders today's address line (`[address, city_name, postcode]` joined) and no "Something wrong?" control.
Put these in ONE new test file next to the sheet (`__tests__/VenueFeedbackSheet.test.tsx` or the folder's existing pattern) unless a matching test file already exists.

## Step 0: inventory first
Before building, write INVENTORY.md at docs/briefs/INVENTORY-venue-add-w4b2.md: every field, state and option this change touches in the admin app (venue editor), the current Website screens and the public page, each with file:line cited, and a GAP list. End with a coverage count (N of M covered). Then build.

## Rules
- HTML entities in JSX; TS strings ASCII only (consistency.matrix test). Compact density; no new dependency.
- New tests for P182 must fail on the unfixed code first (run them before the fix, say so in the PR).

## Files (max 5, ~400 lines)
Size: 5 files, 300 lines (incl. INVENTORY doc; if country plumbing needs types.ts/buildEventPageModel.ts, drop VenueBlock and report it)
`VenueEntity.tsx`, `VenueBlock.tsx` (+ `types.ts`/`buildEventPageModel.ts` only if the snapshot has country), `formatVenueAddress.test.ts`, one new feedback-sheet test file. If country plumbing would push past 5 files, drop VenueBlock and report it.

## Done when
- Tests green; `npm run test:unit` (event-page, pages, lib, src/test), `npm run lint`, `npx tsc --noEmit -p .` clean for touched files; every CI job that applies to the PR run locally (read `.github/workflows`).
- PR body from the template with "Verified on real data" (prod venues country values: GB, United Kingdom, ES, Spain, null; read-only) + honest "Not verified".
- Never write to prod.

Out of scope: quick taps (W4b-1), map, parking/station, admin RPCs.
