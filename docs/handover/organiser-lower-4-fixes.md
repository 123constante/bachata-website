# Handover: organiser lower 4/4 review fixes (PR #3041)

Branch `claude/organiser-lower-ticket-wall`, rebased on current main. Look-only, no switch.

## Done (brief fixes 1-11)
1. Apostrophe control byte 0x19 replaced in spec-big, -more, -sheet, -fulllist; `integrityControlBytes` green.
2. "Show more events" has its own `showMoreBtn` style (1px gold border 0.45, radius 12, min-height 46, 13.5px, margin-top 2); `moreBtn` untouched for other uses.
3. No-flyer look = `NO_FLYER_STYLE` (nightsCardModel) shared by NightsCard, PastHighlights (no saturate filter), SeriesDatesSheet poster. Old coloured fallbacks removed.
4. Year chips sit in their own scrolling row (`overflow-x:auto`, `min-width:0`); "See all events" is `nowrap`, never forces overflow.
5. Day uses model `ticketDateParts` (no leading zero); duplicate `dateParts` deleted.
6. Time is 24h (`HH:mm`), weekday line "Saturday · 20:00".
7. Full past list filters to the active year chip; no chip = all years; chip no longer pre-lit.
8. Gutters 14px sides / 6px top (`SEC_PAD`) in the three lower sections.
9. Deleted `cssUrl` import, `EventRowProps`, `PAST_GRADS`, `buildEventRowProps`, `countdownLabel`, `daysFromToday`, `venueCityLine`, `cardMetaLine`, series branch of `actionLabel`, `seriesTag` (grep showed no other importer).
10. "events hosted" number is gradient text; PastHighlights wrapper has no rem margin.
11. New page-level `src/pages/__tests__/OrganiserProfile.ticketWall.test.tsx` (11 cases).

Not changed (owner decision): hero stats label "Nights hosted" (`organiserStats.ts:157`).

## TAP TABLE
| button | destination | prototype/OLD |
|---|---|---|
| Single ticket | /event/:id (?occurrenceId) | prototype |
| Series ticket | opens dates sheet | prototype |
| Show more events / Show fewer | expands / collapses tickets in place | prototype |
| Sheet date row | /event/:id?occurrenceId | prototype |
| Sheet close | closes sheet | prototype |
| Past stub | /event/:id | prototype |
| Year chip | opens full list filtered to that year | prototype |
| See all events / Hide the full list | toggles full past list (all years) | prototype |
| Full list row | /event/:id | prototype |

## Verified
- tsc (`tsconfig.app.json`): 0 errors in touched files.
- `vitest run src/pages src/modules/profile tests/integrityControlBytes.test.ts`: 74 files, 1488 tests pass.
- `npm run check:mojibake` clean. eslint: no new errors in touched files (pre-existing set-state-in-effect in OrganiserProfile unchanged).

## Not verified
- No 390x844 browser walk and no prod-shape survey this run (no PR/preview access from this worker); spec px values checked by reading only.
- Spec-vs-live pixel offsets of headings (fix 8 "check heading offsets") not measured.
- PR checks (CI) not seen; full `pre-ship` not run.
