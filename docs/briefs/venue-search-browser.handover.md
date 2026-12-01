# Handover: venue name search in the browser (P278), flag off

Branch `claude/venue-search-browser`. Flag `VITE_ENABLE_VENUE_SEARCH_BROWSER` (off = today's edge-function search).

## Done
- `featureFlags.ts`: `venueSearchBrowser` property. Live check `venueSearchBrowserEnabled()` in `venueAdd.ts`, read at call time.
- `venueAdd.ts` `lookupSearch`: flag on = Photon from the browser (6 s abort, UK-first stable sort, `osm` ref kept, same MapResult mapping). Any failure = `lookup_unavailable`.
- `app/csp.ts` connect-src: `https://photon.komoot.io`.
- Tests: `src/modules/organiser/shared/__tests__/venueSearchBrowser.test.ts` (fixtures from the brief), `tests/venueSearchCsp.test.ts`.

## Checks
- vitest `src/modules/organiser/shared tests/venueSearchCsp.test.ts tests/homeMapTileCsp.test.ts src/lib/__tests__/featureFlags.venueAdd.test.ts`: 58 files / 1339 tests green.
- Red-before: with `venueAdd.ts` and `csp.ts` reverted to main, new tests = 12 failed, 5 passed.
- tsc (`tsconfig.app.json`): 0 errors in files touched (27 pre-existing elsewhere). `check:mojibake` clean. eslint on touched files clean.

## Not verified
- 390x844 browser walk with the flag on, and live Photon call from a real browser (no walk done in this run; the sandbox proxy is not known to reach photon.komoot.io).
- Full `npm run lint` chain and `pre-ship`; `scripts/prepush-check.mjs` does not exist here.
- PR not opened (no gh in this run); open from the branch.
