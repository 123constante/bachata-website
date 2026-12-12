# BRIEF organiser lower 6/6: last review nits (PR #3041, round 3)

Size: 3 files, 60 lines.
Brief-version: 2
Branch: `claude/organiser-lower-ticket-wall` (same branch, same PR #3041; fetch and rebase first; do NOT open a new PR). No switch: look-only. Mockup FROZEN: spec files win (`docs/design/organiser-lower-fable/`). HTML entities in JSX; explicit px. Files over 2 KB: edit via scripts/safe-edit.py.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): per fix, the spec/mockup line next to the live file:line. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: no-flyer past stub lacks the mockup filter and an all-undated past list opens empty (round-3 review). -- src/modules/profile/PastHighlights.tsx

## Fixes (all required)
1. `PastHighlights.tsx:57`: the no-flyer stub must carry the mockup filter too: `{ ...NO_FLYER_STYLE, filter: 'saturate(.6) brightness(.85)' }` (`lower-fable.html.md:74`, `.sb .ps` also covers `.ps.none`). Add a test that a no-flyer stub has that filter and a flyer stub too.
2. `OrganiserProfile.tsx:~1260`: when the past list has events but none is dated (no year chips), "See all events" must open and list every row (no filter), not an empty list. Add a test.
3. `NightsCard.matrix.test.tsx:221-231`: the 24-hour case feeds `'20:00'` and expects `'20:00'`, proving nothing. Feed the raw value the model really receives (e.g. an `HH:mm:ss` or ISO local time as the data layer returns) and assert `20:00`, plus one early-morning case (`09:30`).
4. `nightsCardModel.ts:51` `seriesCityLabel` is now only used by `nightsCityWording.test.ts`: delete it and its test lines if grep proves no other importer.

## Files
`src/modules/profile/{PastHighlights,nightsCardModel}`, `src/pages/OrganiserProfile.tsx`, their tests. More than 5 source files or 400 lines: STOP.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile` green; mojibake clean; push; handover `docs/handover/organiser-lower-6-fixes.md` with TAP TABLE (button | destination | prototype/OLD) and honest Verified / Not verified. Do NOT open a PR. Last commit subject must end with the done marker from the ticket.
