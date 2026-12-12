# BRIEF organiser lower 4/4: fix the independent review (PR #3041 FAIL)

Size: 5 files, 300 lines.
Brief-version: 2
Branch: `claude/organiser-lower-ticket-wall` (same branch, same PR #3041; fetch and rebase first; do NOT open a new PR). No switch: look-only. Mockup is FROZEN: the spec files win over the handover notes. Mockup source `docs/design/organiser-lower-fable/lower-fable.html.md`; exact CSS per case `docs/design/organiser-lower-fable/spec-<case>.md` (big, big-more, big-fulllist, big-sheet, few, pastonly, none, noflyer). BUILD FROM THE SPEC FILES. Use HTML entities in JSX; explicit px sizes, never rem Tailwind spacing (`px-5 py-4` etc.) inside this section. Files over 2 KB: edit via scripts/safe-edit.py.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): for each fix below, the spec line it must match next to the live file:line. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: the branch has red CI and visible differences from the mockup found by the independent review. -- src/pages/OrganiserProfile.tsx

## Fixes (all required)
1. RED CI: `tests/integrityControlBytes.test.ts:262` fails: control byte 0x19 (mangled apostrophe) in `docs/design/organiser-lower-fable/spec-big.md:61` ("New Year's Eve Party"), and spec-big-more.md, spec-big-sheet.md, spec-big-fulllist.md. Replace each 0x19 byte with a plain ASCII apostrophe (use a script, then rerun that test).
2. "Show more events" button (`OrganiserProfile.tsx` ~1280, reuses `moreBtn` ~1007): must be spec `button.more` (spec-big-more.md): 1px gold border at 0.45 alpha, radius 12, min-height 46, 13.5px, margin-top 2. Give this button its own style; do not change other uses of `moreBtn`.
3. No-flyer look: spec `div.ps.none` (dark gradient #3a2430 to #100b13, inset gold ring, gold initials) in `NightsCard.tsx` (~10-15,121), `PastHighlights.tsx` (~7-12,63; drop the saturate/brightness filter for no-flyer), `SeriesDatesSheet.tsx` (~43). The sheet poster fallback must equal its ticket's fallback.
4. `PastHighlights.tsx` ~80-82: the year chips row must never widen the page at 390px with up to 10 years: chips wrap or scroll inside their own row (match spec look for 1-3 years exactly); "See all events" must not force overflow. Add a test with 10 years.
5. Day number: `OrganiserProfile.tsx` ~184-189 `dateParts` uses 'dd' (leading zero). Spec: no leading zero ("6"). Use the model's `ticketDateParts` (delete the duplicate) so the tested function is the one the page uses.
6. Time text: `eventTime` ~214-222 gives "8:00pm"; spec weekday line is "SATURDAY · 20:00" (24 hour). Match spec.
7. Full past list filters to the selected year when a year chip is active (mockup `lower-fable.html.md` ~162; spec-big-fulllist ends at "January 2026", 37 rows); with no chip active show all years as the spec does.
8. Gutters: `OrganiserProfile.tsx` ~1241,1292,1306 replace rem `px-5 py-4` with the spec px: 14px side gutter (362px content at 390), 6px top pad for the section. Check heading offsets against spec-big.md.
9. Delete dead code: `cssUrl`, `EventRowProps`, `PAST_GRADS`, `buildEventRowProps`, `venueCityLine` (if unused after), and unused model pieces (`cardMetaLine`, series branch of `actionLabel`, `wording.seriesTag`) only if grep proves no importer.
10. Low: "events hosted" number is gradient text per spec `b.gt`; `PastHighlights` wrapper gap 6px (spec), not rem mb-3 + 6.
11. Tests to add (table-driven, page level): 1 series with 20 dates (one ticket, no Show more, cap line); 5+ tickets = exactly 4 + toggle; month and year divider crossing; day without leading zero; 24h time; chip row with 4 and 10 years; year chip jump + active chip + filtered list; no-flyer look; owner view with create-event slot under the empty ticket.

## NOT in this brief (owner decision, leave as is, mention in PR body)
Hero stats strip label "Nights hosted" (`organiserStats.ts:157`): left alone; a separate job decides it.

## Files
`src/pages/OrganiserProfile.tsx`, `src/modules/profile/{NightsCard,PastHighlights,PastFullList,SeriesDatesSheet,nightsCardModel}`, their tests, 4 spec docs (apostrophe), handover. More than 5 source files or 400 lines: STOP, say so first.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile` and `tests/integrityControlBytes.test.ts` green; mojibake clean; push; leave handover `docs/handover/organiser-lower-4-fixes.md` with a TAP TABLE (button | destination | prototype/OLD, all prototype) and honest Verified / Not verified. Do NOT open a PR. Last commit subject must end with the done marker from the ticket.
