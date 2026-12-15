# Handover: organiser lower 5/5 round-2 fixes (PR #3041, branch claude/organiser-lower-ticket-wall)

Fixes A-K done. Brief: docs/briefs/BRIEF-organiser-lower-5-fixes.md (brief branch).

## Done
- A/B/C: full past list opens on the newest year with its chip lit; hiding the list resets the year. Comment kept on why the list is year-filtered (past fetch limit 5000).
- D: undated events no longer make an "Unknown" chip or list row.
- E: no-flyer stub initials use Georgia,serif. `.sb .ps` filter on `.ps.none` kept as in the frozen mockup. **Owner may veto.**
- F: removed `cityLabel` (series type, `UpcomingListItem`, pass-in), `tag?`, and the `seriesCityLabel` use in the page. The `seriesCityLabel` helper and its test remain (no page reader now; delete if wanted).
- G: removed `fallbackIndex` (NightsCard prop, builder arg), `PastCounts.thisYear`, `venueLine` and their test lines.
- H: `src/components/events/EventRow.tsx` deleted (only that test imported it). Dropped the "organiser (shared EventRow)" render case from listImpressions.surfaces.test.tsx; the organiser surface is still pinned by the static wiring table row in the same file.
- I: dead `md:px-12 md:py-6` classes removed (phone unchanged; desktop stays 14px).
- J: `system-ui, sans-serif` on show-more, See all/Hide, and year chips.
- K: NightsCard matrix test feeds `20:00`, expects `Saturday · 20:00`.

## TAP TABLE (button | destination | prototype/OLD)
| button | destination | prototype / OLD |
|---|---|---|
| See all events | opens list at newest year, newest chip lit | prototype yes / OLD: all years |
| Year chip | list switches to that year, chip lit | prototype yes / same |
| Hide the full list | closes list, year reset | prototype yes / OLD: kept last year |
| Show more events | reveals remaining tickets | unchanged |

## Verified
- tsc --noEmit -p .: 0 errors (run on the commit before this doc).
- `npm run test:unit -- src/pages src/modules/profile src/lib/__tests__/listImpressions tests/integrityControlBytes.test.ts`: 76 files, 1509 tests pass.
- check:mojibake run (see commit).

## Not verified
- No 390x844 browser walk, no prod-shape survey, no Vercel preview checked; no PR body edit (cannot use gh here).
- Undated-event test asserts current behaviour but was not run against the unfixed code.
