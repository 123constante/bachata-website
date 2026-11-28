# Brief: W7b fix (website#2535 r1 BLOCK)

Repo 123constante/bachata-website. Branch: `feat/venue-add-facts-list` (EXISTING, PR #2535 open; push fixes there, same PR). Feature behind `VITE_ENABLE_VENUE_ADD` (off).

Size: 4 files, 150 lines (VenueAddSheet.tsx, VenueMiniMap.tsx or its pure helper, venueAdd.test.tsx, INVENTORY-venue-add-w7b.md).

Design: owner-picked mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ (DESIGN-REGISTRY rows VENUE ADD DANCER FACTS / VENUE ADD PRO); no look change in this fix.

Read the review first: `git fetch origin claude/review-2535-r1 && git show FETCH_HEAD:docs/review/2535-r1.md`.

## Must fix
1. `src/modules/organiser/shared/VenueAddSheet.tsx:135-136`: `'Looking&hellip;'` is a JS string inside `{}`, so it renders the literal text `Looking&hellip;`. Use the JS escape `'Looking…'` (backslash-u-2026 typed as six ASCII characters, never the raw ellipsis character). Make the test assert the exact rendered text (build the expected string with the same `…` escape), not `toContain('Looking')`.

## Fix in the same push
2. Website, phone and wheelchair inputs (`VenueAddSheet.tsx` ~139/142/144): add `disabled={busy}` like the quick taps, so nothing typed during a save is lost.
3. `VenueAddSheet.tsx:43/47`: remove `postRef` written during render. Put `pinPost` in the details effect deps so editing the postcode re-runs details and the mismatch note stays current. This removes the 2 new eslint errors + 1 warning (base 9 errors/2 warnings must not grow).
4. Show "That website doesn't look right" only after the organiser has touched the website field (not on an untouched map prefill).
5. Tests: add a test for the mini-map 1e-6 re-centre tolerance (unit-test the pure compare if the map is mocked); add tests for items 1-4. Run the new tests against the unfixed head a1790932 first and record they fail.
6. PR body: correct the test count to the real number; add the Not verified block honestly. INVENTORY doc: add a file:line list of the dancer-page readers of website/phone/accessibility/parking_json/transport_json (list is in the review doc).

Out of scope: unnamed OSM station (review item 5), any admin change.

## Done
JSX copy uses HTML entities only inside JSX text, never inside JS strings. Run `npx vitest run src/modules/organiser/shared`, `npx tsc --noEmit -p .` (0 errors in touched files), and `npx eslint` on touched files (no new errors vs base). Handover in the PR body: head SHA, Verified / Not verified.
