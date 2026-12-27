# B18 search header totals: handover

PR #3773. Code head 32381af (tsc run on 32381af: 0 errors in branch files).

**Left to do:** paste the body below into PR #3773. It still has the bot stub: editing it needs the REST API, which the worker brief bans.

---

## Summary
B18: the phone search overlay's section headers ("Events (N)") now state how many match, not how many rows were fetched. `searchPublicWithCounts` passes the server's `section_counts` through both hooks; with none in the reply the row count shows as before. The enter-results tab chips use the same numbers so chip and header agree. Events adds festivals from other cities on top of the server's city total.

## Verified on real data
- Shapes surveyed: read-only, London and all cities: "bachata" (events 100/109, people 106, organisers 17/18, venues 2), "an" (events 97/106, venues 34, vendors 1), "london" (people 0), "zzzz" (all 0); search_public_v6 returns no section_counts; 6 upcoming festivals in 5 cities.
- Checks run: new matrix test (9 of 11 red on the unfixed code, later accented-city case added); search, person-page and people tests pass; tsc 0 errors; knip, dancer-area isolation, mojibake, integrity pass; test:unit 44857 passed, 17 failed in 5 files this diff does not touch (database "Invalid API key" contract tests and integrityCouldNotRun).
- NOT verified: production flag values (the overlay needs VITE_ENABLE_SEARCH_V5, the totals need VITE_ENABLE_SEARCH_V7; with V7 off the headers show row counts as before); the 5 failing files against main; e2e; preview URL.

## Phone QA
- Sizes checked: 390x844 and 320x700
- Walked: local dev server on production read data (flags V5, V7, Explore on; writes blocked): typed "bachata", read the headers, pressed Enter, read chips and headers; Events (102), People (106), Organisers (17), no sideways overflow, no page errors.
- Not verified: real handset, Vercel preview, the home page header dropdown (no counts there, unchanged).
