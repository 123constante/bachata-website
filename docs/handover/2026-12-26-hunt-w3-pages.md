# Handover: hunt-w3-pages (B9, B101) [dispatch-ticket:dt_4f68e1099ab9]

Branch `claude/hunt-w3-pages`. Code head SHA: `f9017a0ceb0b5e2aaa7a0b3fa9144d88c184bf08` (this note is the one commit after it). No PR opened.

## PR body (ready to paste)

## Summary
- **B9:** bare `/parties` and `/classes` said London but loaded the visitor's stored city, in both the calendar and its subscribe links. `EventCalendar` now takes a required `citySlug`, fed by the page's `resolvePageCity(...).querySlug`, and no longer reads the stored city. No look change. (hunt_w3_pages_b9_fixed)
- **B101:** `/privacy` said the site was on Vercel and loaded no third-party analytics. It now says it is hosted on Cloudflare with Vercel behind it, and discloses Cloudflare Web Analytics (static.cloudflareinsights.com). `PRIVACY_VERSION` is 2026-12-26. (hunt_w3_pages_b101_fixed)
- `/tonight` was named in B9 as having the same split. On current main it already queries the page city, so it is unchanged.

## Verified on real data
- Shapes surveyed (read-only, counts): none. No query or data shape changed; only which city slug is sent.
- Checks run:
  - New tests failed before each fix (4 of 5 city cases; the fifth, no stored city, already worked) and both privacy tests; all pass after.
  - `npx tsc --noEmit -p .`: clean.
  - Full unit suite: the failures left are 17 tests in 5 files (contract tests and `integrityCouldNotRun`) that also fail on clean `origin/main` here. Two `listingRequestForm.variant` tests failed once in the full run and pass alone. One `AccountSliceB` date assertion failed because of the new privacy date; it is updated and passes.
  - `npm run lint`: 8 of 40 links are not green; the failure lines are the same as on clean `origin/main`.
  - `check:integrity`: ok. `scripts/prepush-check.mjs` does not exist.
  - Code review (low, one round): no findings.
- NOT verified: see Phone QA.

## Test changes to existing files
- `EventCalendarNoCity`, `EventCalendarMonthStep`, `failedLoadIsNotEmpty`: pass the now required `citySlug`. The "no stored city means London" case goes through `resolvePageCity`; the new `calendarPageCity` test also covers it at page level.
- `AccountSliceB`: privacy "Last updated" date.

## Phone QA
- Sizes checked: 390x844
- Walked: local dev server with a stub Supabase that returns empty lists, stored city Birmingham: `/parties` and `/classes` requested london-gb, `/city/bristol-gb/parties` requested bristol-gb, `/privacy` read by screenshot. No sideways scroll.
- Not verified: live data, the live site and the live beacon script (this session's network blocks both); 360x640; e2e suites.

## Owner notes
- The script and host facts for B101 come from the brief's live curl and `app/csp.ts`, not from a fresh look at the live site. "Cloudflare says the script does not use cookies or local storage" is Cloudflare's documented claim.
- "Vercel as the server behind it" assumes Vercel is still the origin. If it has been removed, drop those words.
- The guard the brief suggested for prod-smoke (live HTML) was not built. Instead a unit test fails if a new CSP `script-src` host is not named on `/privacy`. It cannot see scripts Cloudflare injects from a host already allowed.
