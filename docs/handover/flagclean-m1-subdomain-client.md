# Handover: flag cleanup M1 (eventSubdomainLinks client key)

Status: PARTIAL. The 5 brief files are done. 5 other existing tests now fail, so per the brief this stops here and those tests become M1b.

## Done
- `src/lib/featureFlags.ts`: removed the key and its comment.
- `scripts/flag-expiry.json`: removed "eventSubdomainLinks".
- `src/lib/seo/eventHref.ts`: dropped the flag condition and the flags import; doc comment fixed.
- `src/lib/seo/eventHref.test.ts`, `tests/buildEventListJsonLd.test.ts`: removed the mock and the flag-OFF cases; ON assertions kept.
- `eventPageUrl.test.ts` left alone, as briefed. `app/` untouched.

## M1b: tests that expected the flag-OFF /event/<slug> link (NOT edited)
- `src/modules/areas/__tests__/areas.fixpass.test.tsx` ("keeps the order the server sent": expects /event/mid etc.)
- `src/modules/areas/__tests__/teacherShare.test.tsx` (3 tests: expect http://localhost:3000/event/alpha, now https://alpha.bachatacalendar.co.uk/)
- `src/modules/event-page/bento/NightNotes.test.tsx` ("shows the lines, the button and the specified colours": expects href="/event/lux?occurrenceId=d")

All three pass on origin/main without this change.

## Verified
- `node scripts/check-flag-expiry.mjs`: passed.
- `npm run check:mojibake`: clean.
- `npx vitest run src tests/client tests/buildEventListJsonLd.test.ts`: 33145 passed, 5 failed (the M1b tests above).
- `tsc -p tsconfig.app.json --noEmit`: 0 errors in the touched files (25 errors in the repo overall, none from this change).
- `grep -rn eventSubdomainLinks src scripts tests`: only the dead mock in `eventPageUrl.test.ts` (left on purpose).

## Not verified
- The 390x844 browser walk (no UI change).
- `pre-ship`. No PR opened: gh is unavailable here, so the owner or the next step must open it.
- The brief's blob sha differs from the dispatch's stated sha (ced9fe5 vs 5ba7931). The brief branch was re-landed; the content was followed as found.

## Next
Land M1b by updating the 3 test files above to the subdomain-link expectations, then open and merge the M1 PR.
