The new venues page on real data (part 1), now server-rendered with one address for London (part 2). Fix-of #3862.

**Part 2**
- `/venues`: the server sends one H1, every London venue with its events and full dates, station line and photo, the areas sentence, and BreadcrumbList + ItemList data in screen order. The approved screen takes over at once from the same rows, with no second load.
- `/city/london-gb/venues` answers 301 to `/venues` and keeps `?area` and `?date`, for people and bots. `middleware.ts` would have answered bots first with a card, so it now lets this address through.
- Other cities have their own title, description and canonical. A slug that is not a switched-on city keeps its 404 and is noindex.
- Our own London links go to `/venues` (`buildCityPath`).
- Area and date taps no longer ask the server again.
- The look and copy of the approved screen did not change: its sort and walk-line code moved to `venueFaces.ts` so the server uses the same copy.

**For the owner**
- **`/venues` is now always London.** Before, a visitor whose saved city is Birmingham saw Birmingham there under a London title, and the 301 would have sent old London links to Birmingham too. The top menu still takes them to their own city. The "Venues" chip on the Dancers and DJs pages, and Back on a venue page, link to plain `/venues`, so there they now see London.
- Server cards, not the real screen: the screen says "Tonight" and "Today", which a cached page must not. For a moment before the page wakes up, the plain cards show without the round emblem, areas and dates.
- A Birmingham link shared on WhatsApp gets a card without the station words: the card code cannot see whether the city has stations.
- Over the brief's file list: `middleware.ts` (bots before the 301), `app/components/VenuesRoute.tsx` (shared by both routes), `VenuesScreen.tsx` / `venueFaces.ts` (one mapping), `Venues.tsx`, tests.

**Tests changed**
- `loadVenueRows.london`, `siteStructureS4b4b`: the loader now returns full rows, so the same facts are checked through `venueFaces`; a failed read is `null`, no longer an empty list.
- Part 1's changed tests are listed in `docs/handover/2026-12-28-venues-page-pr-body.md`.

**Six situations**

| Situation | Result |
|---|---|
| Signed out | server page and 301 work for browser and Googlebot user agents |
| No signal | server read fails: page still answers 200, cached at most 60s, screen says "Couldn't load venues.", Try again works |
| Reload or Back | `?area` and `?date` kept through the 301, reload and Back |
| Second save | n/a, nothing is saved |
| Account type | same for every account |
| Off or not loaded | no switch of its own (registered with the other list pages behind `VITE_ENABLE_PEOPLE_SSR`); empty server rows: the screen loads the list itself |

**CI steps run in the cloud sandbox**

| Step | Result |
|---|---|
| Unit (`test:unit`, 8 parts, plus the timing group) | 47,595 passed, 18 failed. 1 was this change (a test pinned the removed "on one map" words): fixed, now passes. The other 17 are part 1's list: 12 live-database tests (no working keys here) and 5 `integrityCouldNotRun`. After the last code changes only the venues, city and middleware tests were run again |
| tsc, knip, dancer isolation, mojibake, integrity, legacy tables and program reads, plan hygiene, chunk cycles, build | pass |
| `check:images`, `lint:architecture`, `check:rpc-typing`, `check:wallclock-brand`, `check:p3-refusal-reasons` | fail, as in part 1 on main; no file of this PR is named |
| `check:bundle-budget`, `check:first-load-requests`, `check:lazy-route-css` | fail or cannot run here: the first cannot read `vite.config.ts` (not touched by this PR), the second finds no prerendered page, the third names no venues file. **So the page weight was not measured** |
| Production-build browser suite | stopped at the time limit after 67 of 73, with 32 failures on organiser and sign-in screens. 31 of them also fail on main; the other, the sign-in code box, failed 2 of 3 runs here and did not fail in one run on main. This PR touches no sign-in code, but the cause was not found |
| `test:e2e`, `test:e2e:p3`, phone suite | not run again: no spec in them opens a venues page |

## Verified on real data
- Shapes surveyed: read-only on production, 2026-12-29. 69 venues: 63 London, 2 Birmingham, 1 each Budapest, Gammarth, Istanbul, Nottingham. `week_events` is live on all 69 rows, filled on 11; 27 have a next event; 1 London venue has no photo, 2 have no walkable station; no row lacks a slug. Switched-on cities: London and Birmingham only.
- Checks run: tests over those shapes; production build served locally with 21 rows copied from production (photo files replaced by a plain picture); browser walk of the 301, area tap, reload, venue and Back, Birmingham, unknown city, failed server and Try again. No hydration error in any of them.
- NOT verified: the live database behind the page; real photos; the 301 on the real Vercel and Cloudflare edge (the middleware rule is checked by test, not by running it); Google's rich-results test; PR checks on GitHub (not readable from this run).

## Phone QA
- Sizes checked: 390x844
- Walked: `/venues` with and without JavaScript, old London link with area and date, reload, Back, Birmingham, failed load and Try again. No sideways spill.
- Not verified: a real phone, iOS Safari
