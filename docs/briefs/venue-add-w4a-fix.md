# Brief W4a-fix: fix review r1 of website#2531 (organiser one-box add venue)

Repo 123constante/bachata-website. Branch `feat/venue-add-organiser-box` (EXISTING branch of open PR #2531; check it out, add commits on top, push to the same branch; do NOT open a new PR). Read this brief with `git fetch origin brief/venue-add-w4a-fix && git show FETCH_HEAD:docs/briefs/venue-add-w4a-fix.md`. NEVER run `gh api` (it stalls on a permission prompt here).

Source: review `docs/review/2531-r1.md` on branch `claude/review-2531-r1` (verdict BLOCK, head 33c2dc8c). Read it first: `git fetch origin claude/review-2531-r1 && git show FETCH_HEAD:docs/review/2531-r1.md`. Original brief: `docs/briefs/venue-add-w4a.md` on `brief/venue-add-w4a`. Design: owner-approved mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ (DESIGN-REGISTRY row "Venue add + addresses"); no design change in this fix. Still behind `VITE_ENABLE_VENUE_ADD` (off); flag off = today's screens exactly.

Size: 4 files, 200 lines

## Work: fix ALL of findings 1-7 and nits 9-11 (nit 8 too: one line)
1. BLOCK `src/modules/organiser/shared/venueAdd.ts:90,92`: raw U+2019 in "can't" / "You've" fails `consistency.matrix.test.tsx`. These are .ts strings rendered as text, so use the plain ASCII apostrophe `'` (or `’` escape if the matrix test accepts it; run the test to decide). No raw Unicode punctuation anywhere in the touched files.
2. BLOCK `venueAdd.ts:69` `createVenue` always sends `country: 'United Kingdom'`; the RPC then overwrites the city's ISO country code (prod stores GB/ES/HU/TR/TN). Fix: do NOT send `country` at all. Test: the RPC payload has no `country` key.
3. `VenueAddSheet.tsx:34-44` stale-response race: bump `seq.current` in the effect cleanup (and on mode switch / place set) so an old answer can never fill the card. Test with two deferred lookups resolving out of order.
4. `VenueAddSheet.tsx:48-54` box editable while a link/postcode lookup is in flight: when the answer arrives, ignore it unless the box text still equals the text that was sent (keep the box editable). Test.
5. `venueAdd.ts:44` search drops the house number: `venue-lookup` search results already return `housenumber` (admin `_shared/venueLookup.ts:142`). Street = `[housenumber, street].filter(Boolean).join(' ')`. Test.
6. `venueAdd.ts:72` and `errorCopy` fallback: a SAVE failure (network throw, unknown RPC error, `unauthorised`, `bad_input`, `too_large`, empty/odd answer) must show "Couldn't save. Check your signal and try again." (ASCII apostrophe, see 1), NOT the map-search line. Keep the map-search line for LOOKUP failures only. Split into `lookupErrorCopy` / `saveErrorCopy` (or a `context` argument). Keep the existing specific lines (permission_denied, rate limit, invalid_payload text). Table test every reason in both contexts.
7. `VenueAddSheet.tsx:31` draft: clear the `venue-add-draft` storage when the box is emptied AND when an existing listed venue is picked (`onPickListed` ~:111 calls `clearDraft`). Test both.
8. (nit) Nearby "Yes, use that one" (`VenueAddSheet.tsx:76`, `sheets.tsx:50`): pass the nearby venue's city if the answer has it (else null as now); show all nearby venues (list), not only `venues[0]`, each with its own "Yes, use this one" button.
9. (nit) Delete `formatAddress` in venueAdd.ts:103; use `formatVenueAddress` from `src/lib/formatVenueAddress.ts` (one shared mapping per fact, project rule).
10. (nit) `VenueAddSheet.tsx:74`: drop hard-coded `#3a3000/#e5c100`; use the existing `p3-warn` class (see `src/modules/organiser/p3/new/sheets.tsx:78`).
11. (nit) City and postcode inputs: `maxLength` (city 80, postcode 10; street 300 matches the RPC cap).

## Files (only these)
`src/modules/organiser/shared/venueAdd.ts`, `src/modules/organiser/shared/VenueAddSheet.tsx`, `src/modules/organiser/p3/new/sheets.tsx`, `src/modules/organiser/shared/__tests__/venueAdd.test.tsx`. Add the review's "Tests missing" too: country payload, double tap Save sends one RPC, stale race, `sheets.tsx` onPickNew mapping into the draft.

## Rules
- Typed input is never lost on any error (box text + card fields stay in state and sessionStorage until a successful save).
- JSX copy uses HTML entities (`&rsquo;`), never raw curly quotes. Tap targets explicit 48 px. Compact density.
- No new dependency. No change to the RPC or edge function (venue-lookup is now LIVE on prod; do not call it from tests: mock it).
- Run every CI job that applies (read `.github/workflows`): at least `npm run test:unit` (incl. `consistency.matrix.test.tsx` green), `npm run lint`, typecheck with `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit -p .` (P112). Paste results in the PR body.
- Update the PR #2531 body (template "Verified on real data" + honest "Not verified": no prod save by the worker, no live walk). Update `docs/handover/venue-add-w4a.md` only if a line there is now wrong (counts as the 5th file).
- Never write to prod. Never test on real organisers.
- Final commit subject ends `[worker-done <ticket>]`.
