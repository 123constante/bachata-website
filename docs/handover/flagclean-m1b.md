# Handover: flag cleanup M1b (tests expecting the flag-OFF event link)

Status: DONE. Tests only; no app code touched.

## Done
- `areas.fixpass.test.tsx`: "keeps the order the server sent" now expects `https://<slug>.bachatacalendar.co.uk/`.
- `teacherShare.test.tsx`: 3 tests now expect `https://alpha.bachatacalendar.co.uk/`.
- `NightNotes.test.tsx`: expects `href="https://lux.bachatacalendar.co.uk/?occurrenceId=d"` (occurrenceId query kept; confirmed by the passing run).

## Verified
- `npx vitest run src/modules/areas src/modules/event-page tests/buildEventListJsonLd.test.ts src/lib/seo`: 84 files, 942 tests passed.
- `grep -rn eventSubdomainLinks src scripts tests`: only the known dead mock in `eventPageUrl.test.ts`.
- `npm run check:mojibake`: clean.

## Not verified
- tsc not run (tests-only, string literals changed).
- pre-ship and the full suite were not run.
