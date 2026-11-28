# Brief W7b: check card facts list (station, parking, website, phone, wheelchair) + 2534 nits (Website)

Repo 123constante/bachata-website. Branch `feat/venue-add-facts-list` (from main, AFTER website#2534 is merged; if `src/modules/organiser/shared/VenueMiniMap.tsx` is not on main, stop and say so). Owner said "build this" on mockup v2 (2026-11-28, https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ screen 4, the facts rows and the wheelchair tick). Behind `VITE_ENABLE_VENUE_ADD` (off). Flag off = today's screens exactly.

Read the brief with `git fetch origin brief/venue-add-w7b && git show FETCH_HEAD:docs/briefs/venue-add-w7b.md`. NEVER run `gh api` (it stalls on a permission prompt here).

## Goal
On the "Add a venue" check card (`src/modules/organiser/shared/VenueAddSheet.tsx`), under the address fields and above the quick taps, show a small facts list that fills itself from the pin, and save the facts into existing venue columns. Mockup copy:

| Row | Shows | Saves (only when it has a value) |
|---|---|---|
| Nearest station | `London Bridge &middot; 12 min walk` (auto) or `None found nearby` | `transport_json: { nearest_stations: [{ station, line_names, walking_distance_minutes }] }` |
| Parking nearby | `Car park 4 min walk` / `Paid car park 4 min walk` (auto) or `None found nearby` | `parking_json: { parking_available: true, nearby_parking_notes: "<the same words>" }` |
| Website | optional input, prefilled from the map when known | `website` |
| Phone | optional input, prefilled from the map when known | `phone` |
| Tick: "Step-free / wheelchair access" | ticked when the map says `wheelchair = yes`, else unticked | ticked = `accessibility: "Step-free / wheelchair access"`; unticked = key NOT sent (never claim "no access") |

## Where the facts come from (already deployed, do not change the server)
- Edge function `venue-lookup`, body `{ mode: 'details', lat, lng, postcode?, osm? }` (call it through the existing `invokeLookup` in `src/modules/organiser/shared/venueAdd.ts`). Answer: `{ ok: true, details: { station: { name, distanceM, walkMinutes, lines: string[] } | null, parking: { name, distanceM, fee } | null, venue: { website, phone, wheelchair: 'yes'|'limited'|'no'|null } | null, postcodeDistanceM?, postcodeMismatch? } }`. Server code to read: admin repo `supabase/functions/_shared/venueLookup.ts` `details()` (~line 264).
- Search results now carry `osm` (e.g. `"N12345"`, `"W678"`): add `osm?: string` to `MapResult` and `Place`, keep it through pick, draft and reopen, and pass it to details (only map-search places have it; postcode / link places do not).
- Parking walk minutes: `Math.max(1, Math.round(distanceM * 1.3 / 80))` (same rule the server uses for stations). `fee` `'yes'` = "Paid car park", anything else = "Car park"; if `parking.name` is set use it in place of "Car park" ("Paid" prefix stays).
- `postcodeMismatch === true`: show one note under the map: `The pin is <postcodeDistanceM> m from the postcode. Drag it if it&rsquo;s wrong.` Nothing else changes.

## When to call details
- Once when the check card opens with a pin, and again after the pin is dragged (debounce ~600 ms; ignore stale answers with a sequence number, like the search does).
- Never block anything on it: while loading the station and parking rows say `Looking&hellip;`; on any failure (`ok:false`, network error, slow > 8 s) they say `None found nearby` and Save still works.
- Prefill never overwrites what the organiser already typed or ticked (track "touched" per field).

## Draft and save rules
- website, phone, wheelchair tick and their "touched" flags go into the sessionStorage draft (`venue-add-draft`) and survive error and reopen; old drafts without them load fine. Auto station / parking are NOT stored in the draft (they are re-fetched).
- Website: trim; if it has no scheme add `https://`; send only if it then matches `^https?://\S+$` and is at most 300 chars, else show `That website doesn&rsquo;t look right` under the field and do not send it (Save still works without it). Phone: trim, max 40 chars, send only if non-empty.
- A venue with no details answer and nothing typed sends EXACTLY today's payload (no new keys). Keys never sent as null or empty.
- The DB already takes all of these via `organiser_create_venue_v1` -> `_organiser_venue_apply_facts_v1` (allowed json keys: parking_json `nearby_parking_notes`, `parking_available`; transport_json `nearest_stations`, `notes`). No migration, no admin repo change.

## Nits from 2534-r1 (open problem P197, fix all)
1. `VenueAddSheet.tsx` ~96: pass `busy` to the mini map and turn marker dragging off while saving (a pin moved during a save is dropped on success today).
2. `VenueMiniMap.tsx` 41-46: the re-centre effect runs after every drag (6-dp rounding); compare with a 1e-6 tolerance so a drag does not re-centre, or make the comment true.

## Step 0: inventory first
Before building, write docs/briefs/INVENTORY-venue-add-w7b.md: every field, state and option this touches (each facts row x loading / found / none / failed / prefilled / typed; draft keys; payload keys; the DB columns and how the dancer event page reads them today, file:line), with a GAP list and a coverage count (N of M covered). Then build.

## Rules
- Typed input never lost on any error (draft keeps website, phone, tick, pin, quick taps).
- HTML entities in JSX, never raw curly quotes or dashes; TS strings ASCII only (consistency.matrix fails on bytes > 0x7F).
- Reuse `p3-*` classes; no hard-coded colours; no new dependency. Compact density. Tap targets explicit px (html font-size is ~13.5px on phones); inputs 16px font so iOS does not zoom.
- `aria-live="polite"` on the facts list so a screen reader hears when station / parking arrive.

## Files (max 5, ~400 lines)
Size: 5 files, ~390 lines (incl. INVENTORY doc)
1. `src/modules/organiser/shared/venueAdd.ts` (details call + parse, osm, facts payload, draft keys, website/phone cleaners)
2. `src/modules/organiser/shared/VenueAddSheet.tsx` (facts list rows, inputs, tick, mismatch note, busy to map)
3. `src/modules/organiser/shared/VenueMiniMap.tsx` (nits 1, 2)
4. `src/modules/organiser/shared/__tests__/venueAdd.test.tsx` (details found -> rows + payload; details failed / slow -> "None found nearby" + payload unchanged; wheelchair yes -> ticked + accessibility sent; limited/no/null -> unticked + no key; typed website not overwritten by prefill; website without scheme gets https://; bad website not sent + message; phone > 40 not sent; osm kept through draft and passed to details; stale details answer ignored; drag re-fetches; marker not draggable while busy; untouched venue -> exactly today's payload)
5. `docs/briefs/INVENTORY-venue-add-w7b.md`

## Done when
- Tests above green, and the nit tests run against the unfixed code first (they must fail there).
- `npm run test:unit` (organiser + src/test), `npm run lint`, `npx tsc --noEmit -p .` clean for touched files; every CI job that applies to the PR run locally (read `.github/workflows`), including perf budgets.
- PR body from the template with "Verified on real data" (prod shapes: 75 venues; transport_json nearest_stations rows already use `{station, line_names, walking_distance_minutes}` (+ optional `mode`); parking_json parking_available true 6 / false 2 / absent 67; website 15/75, phone 13/75, accessibility 7/75 free text) + honest "Not verified". Do not put the PR body in a file at the repo root.
- Never write to prod. Never test on real organisers.

Out of scope: photo (W7c), dancer event-page display changes, admin repo, venue-lookup server code.
