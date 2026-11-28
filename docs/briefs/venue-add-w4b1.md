# Brief W4b-1: venue check card quick taps + W4a review nits (Website)

Repo 123constante/bachata-website. Branch `feat/venue-add-quick-taps` (from main). Owner said "build this" on mockup v2 (2026-11-28). Behind `VITE_ENABLE_VENUE_ADD` (off). Flag off = today's screens exactly.

Read the brief with `git fetch origin brief/venue-add-w4b1 && git show FETCH_HEAD:docs/briefs/venue-add-w4b1.md`. NEVER run `gh api` (it stalls on a permission prompt here).

## Goal
On the "Add a venue" check card (`src/modules/organiser/shared/VenueAddSheet.tsx`, merged in #2531), the organiser can tap four quick facts for dancers before **Save venue**. Skipped = not sent = hidden from dancers. Also fix the 4 review nits from `docs/review/2531-r2.md` (branch `claude/review-2531-r2`).

## Server (already on prod, do not change)
`organiser_create_venue_v1(p jsonb)` already passes `p` to `_organiser_venue_apply_facts_v1`, which accepts:
- `floor_type` text (max 60), `water_situation` text (max 300), `cloakroom_available` boolean, `bar_available` boolean. A key that is absent is left alone (null on a new venue). Wrong type -> `invalid_payload: <key> must be ...`.

## Quick taps (copy final; mockup v2 screen 4)
Under the Postcode field, a label "Quick taps for dancers", then chip rows (each chip a toggle button, `aria-pressed`, min height 48 px explicit px, tap the chosen chip again to clear it):
- **Floor**: Wood / Sprung / Tiles / Concrete -> `floor_type` = that word exactly ("Wood", "Sprung", "Tiles", "Concrete").
- **Cloakroom**: Yes / No -> `cloakroom_available` true / false. (Owner click 2026-11-28: Yes/No only, NOT Free/Paid/None; the column is boolean.)
- **Bar**: Yes / No -> `bar_available` true / false.
- **Free water**: Yes / No -> `water_situation` "Free water" / "No free water".
- Note under them: "Skip any you don&rsquo;t know. Skipped ones don&rsquo;t show to dancers."
- A fact with no chip chosen is NOT put in the payload (never send null for it).
- Store chosen facts in the `Place` draft (sessionStorage `venue-add-draft`) so they survive any error and reopen; `loadDraft` must accept old drafts without the facts (no crash, facts empty) and drop values outside the allowed sets.
- Check how the dancer side renders these four columns today (`src/components/venue/FeaturePillsRow.tsx`, `VenueAtAGlance.tsx`, `src/modules/event-page/buildEventPageModel.ts`) and make sure "No free water" and false booleans do not render as a misleading positive. If a change there is needed, report it under Not verified instead of editing (out of file budget) unless it fits in the 5 files.

## Nits from 2531-r2 (fix all)
1. `venueAdd.test.tsx` stale-race test: add the r1 case: search in flight, pick a result (or type a link), resolve the old search with an error, assert no `venue-add-error` on the card. Must fail if the `seq.current++` bump on pick is removed.
2. `VenueAddSheet.tsx` nearby "Yes, use this one" buttons: `disabled={busy}` (No-then-Yes double action).
4. `venueAdd.ts` `createVenue`: a data answer `{ok:false, reason:'invalid_payload'}` maps to "Those details don&rsquo;t look right. Check the pin and try again." (use an ASCII apostrophe in the TS string, `'`; HTML entity only in JSX).
5. Rate-limit test row: use the real message `'rate_limited'`.
(Nit 3, nearby city_name, is admin-side: leave.)

## Step 0: inventory first
Before building, write INVENTORY.md at docs/briefs/INVENTORY-venue-add-w4b1.md: every field, state and option this change touches in the admin app (venue editor), the current Website screens and the public page, each with file:line cited, and a GAP list. End with a coverage count (N of M covered). Then build.

## Rules
- Typed input never lost on any error (draft keeps fields + facts).
- HTML entities in JSX, never raw curly quotes or dashes; template-literal / TS strings ASCII only (consistency.matrix test fails on bytes > 0x7F).
- Reuse `p3-*` classes; no hard-coded colours; no new dependency. Compact density.
- Saving with no taps sends exactly today's payload (no fact keys).

## Files (max 5, ~400 lines)
Size: 4 files, 350 lines (incl. INVENTORY doc)
1. `src/modules/organiser/shared/venueAdd.ts` (Place facts, payload, draft, invalid_payload copy)
2. `src/modules/organiser/shared/VenueAddSheet.tsx` (chips, nearby disabled)
3. `src/modules/organiser/shared/__tests__/venueAdd.test.tsx` (table tests: each chip -> payload key/value; no taps -> no fact keys; tap twice clears; draft restore with facts; old draft without facts; bad draft values dropped; nits 1, 4, 5; nearby Yes disabled while busy)

## Done when
- Tests above green, and run against the unfixed code first for nits 1/2/4 (they must fail there).
- `npm run test:unit` (organiser + src/test), `npm run lint`, `npx tsc --noEmit -p .` clean for touched files; every CI job that applies to the PR run locally (read `.github/workflows`).
- PR body from the template with "Verified on real data" (prod shapes: floor_type values seen on prod are "wood", "Sprung (multi-purpose vinyl)", null; cloakroom/bar true/false/null; water_situation free text or null) + honest "Not verified".
- Never write to prod. Never test on real organisers.

Out of scope: mini map / drag pin, station + parking facts (OSM), website/phone/wheelchair/photo, P182/P183 (W4b-2), admin nits.
