Branch: claude/party-week-tests
Size: 3 files, ~120 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: After-party 7-day picker -- close test gaps from reviews 2678-r1 and 2679-r1 (P279). Tests only.

VITE_ENABLE_PARTY_WEEK is ON in production since 2026-12-01. These are missing tests found by two reviews; no product change. Work on a NEW branch from `main`. NEVER run `gh api`. Change ONLY test files; if a test shows a real bug, stop, do not fix product code, and write the bug in the PR body.

## What main lacks
- PosterHomePlain test has no refunded row with the flag on -- grep: refunded src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx
- picker test has no ok:false busy row -- grep: ok: false src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx

## Files
1. (2678-r1 N1) Nights: no test fails if `NightsScreen` stops passing `ticketDates` to the picker. Add to `src/modules/dancer-app/screens/nights/__tests__/partyWeekMount.test.tsx`: flag on, one ticket night with QR shown -> the picker gets that date (TIX badge on that day, or the mocked picker's printed props -- copy how that file mocks the picker today). Prove it: temporarily delete `ticketDates={ticketDates}` in NightsScreen, the new test must go red; then restore (do NOT commit the deletion).
2. (2678-r1 N2) `src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx`: busy re-enable is tested only for a successful join (see 'disabled while a join is pending, enabled after'). Add a table test: pending LEAVE that succeeds, join that returns ok:false, join that throws (network error) -> buttons disabled while pending, enabled after, in all three.
3. (2679-r1 N2, N3) `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`, flag on: (a) ticket night whose tickets are all refunded/cancelled -> picker gets ticketDates [] and startDate = the night date; (b) a ticket with a malformed eventDate (e.g. 'soon') -> ticketDates [] and startDate null, no crash.

## Do not touch
Any non-test file. supabase/**, workflows, scripts/**, .env*, featureFlags.ts.

## Done when
`npx vitest run src/modules/dancer-app/screens/nights src/modules/dancer-app/screens/home` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; `\u` escapes only in test strings, never raw ellipsis, middle dot or curly quotes. PR body from template ("Verified on real data": tests only, no prod change), title `test(dancer-app): after-party week picker test gaps (P279)`.
