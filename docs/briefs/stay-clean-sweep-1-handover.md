# Stay clean, sweep 1: handover and PR body

Branch `claude/stay-clean-sweep-1`. I could not open the PR from the cloud worker (`gh pr` and `gh api` are not allowed), so open it from this branch and paste the body below.

## Verified on real data
- Shapes surveyed: none needed. This is a switch deletion that keeps the ON behaviour, with no database or data-shape change. The three switches have been ON in production for 50 to 211 days.
- Checks run: `tsc -p tsconfig.app.json --noEmit` 0 errors; `node scripts/check-knip.mjs` PASS (baseline shrunk by 1, nothing added); `npm run check:mojibake` clean; `npm run build` OK; `npm run test:unit` 38113 passed, 27 failed in 8 files (see NOT verified); the 2 failures this change caused were fixed and the files re-run green; grep for the three switch names (outside `docs/`) finds nothing.
- NOT verified: the 6 remaining unit failures are not from this change and were not compared against `main`: 5 contract tests need network (`fetch failed`), and `integrityCouldNotRun` is environment-bound. `newNightGaps` failed once and passed on re-run. `npm run lint` has 5 failing links, none in files this PR touches: `no-social-word`, `lint:architecture`, `check:rpc-typing`, `check:wallclock-brand`, `check:journey-grid`. The other CI jobs were not run locally.

## Phone QA
- Sizes checked: none.
- Walked: nothing. No preview was available to this worker.
- Not verified: `/venue-entity/<venue>`, `/map`, `/search` with the level filter, `/djs`, `/dancers` at 390x844 still need a walk on the preview.

## Deleted files
- `src/pages/__tests__/w1PeopleListsPage.test.tsx` (only tested the OFF tiles)
- `src/pages/__tests__/__snapshots__/w2aWallPages.test.tsx.snap` (only OFF snapshots)

## Conditions simplified (ON kept)
- `featureFlags.ts`: removed `venueDetail`, `searchV6`, `peopleWall`. `.env.example`: removed `VITE_ENABLE_VENUE_DETAIL`.
- `app/routes/venue-entity.tsx`: removed the locked loader branch, `ComingSoonGate` and the `locked` meta branch.
- `app/routes/sitemap.tsx`: venues are always fetched.
- `src/pages/CityMap.tsx`: venue directory query always enabled, no early return.
- `src/lib/searchRpc.ts`: RPC is `search_public_v7` if `searchV7`, else `search_public_v6`. `p_level`, `derivedLevel`, `levelVoteCount` always set. The v5/v4 branches are gone.
- `src/hooks/useSearchResults.ts`: same RPC choice, `p_level` always sent, query key always carries `'v6', levels`.
- `src/pages/SearchResults.tsx`: levels always parsed, chips, badge and unrated line always shown.
- `src/pages/DJs.tsx`, `src/pages/Dancers.tsx`: only the face wall remains. Hero cards always go to `HOME_ANNOUNCE_HREF` and `MEDIA_BOOKING_HREF`. Unused imports removed.
- Tests: flag keys removed from mocks, OFF cases deleted, `directoryAttendance.today` snapshots updated to the wall, two stale `KNOWN_UNROUTABLE` entries removed.
- `docs/ci-guard-notes.md`: Knip "Not covered" text moved into the Checks cell.
