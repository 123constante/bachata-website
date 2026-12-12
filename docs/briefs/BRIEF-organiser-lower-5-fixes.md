# BRIEF organiser lower 5/5: fix the re-review (PR #3041 FAIL round 2)

Size: 5 files, 250 lines.
Brief-version: 2
Branch: `claude/organiser-lower-ticket-wall` (same branch, same PR #3041; fetch and rebase first; do NOT open a new PR). No switch: look-only. Mockup is FROZEN: spec files win. Mockup source `docs/design/organiser-lower-fable/lower-fable.html.md`; exact CSS `docs/design/organiser-lower-fable/spec-<case>.md`. Use HTML entities in JSX; explicit px sizes. Files over 2 KB: edit via scripts/safe-edit.py.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): per fix, spec line next to live file:line. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: the branch still differs from the mockup (full past list year, stub font, dead code) per the round-2 independent review. -- src/pages/OrganiserProfile.tsx

## Fixes (all required)
A. Full past list opens on the NEWEST year, chip lit (mockup `yr = S.yr || years[0]`, `lower-fable.html.md` ~160; spec-big-fulllist.md:111 `button.yc.on "2026"`, ends at "January 2026"). `OrganiserProfile.tsx` ~1240-1262 and `PastHighlights.tsx` ~549: `activePastYear` null must resolve to `years[0]` when the list is open. Fix test `OrganiserProfile.ticketWall.test.tsx:177-183` to assert this (only newest-year rows, newest chip `aria-pressed=true`).
B. `onToggleList` (~1249): closing the list must reset `activePastYear` so reopening starts on the newest year. Add test: tap 2025, hide list, see all again => newest year lit.
C. Falls out of A (only one year drawn). Keep a comment on why the list is year-filtered (past fetch limit 5000).
D. `pastByYear` (~776): events with a missing date must not make an "Unknown" chip. Drop them from chips and the list (or show only in a no-chip state if none have dates). Add test.
E. `PastHighlights.tsx:507`: no-flyer stub initials use `Georgia,serif` (not SERIF/Cormorant), as ticket and sheet already do. Keep the `.sb .ps` filter on `.ps.none` as in the frozen mockup (mockup wins over brief 4 line 3); list this in the PR body as "owner may veto".
F. Dead code: `cityLabel` and `tag?` in `buildNightsCardProps` series type, `seriesCityLabel` use and its pass-in (~1194), `UpcomingListItem.cityLabel` (~96): delete only if grep proves no reader.
G. Dead code: `NightsCardProps.fallbackIndex`; `PastCounts.thisYear` and `venueLine` if used only by tests: delete them and the test lines.
H. `src/components/events/EventRow.tsx`: delete if only `src/lib/__tests__/listImpressions.surfaces.test.tsx` imports it, and fix that test so it still covers what it meant to (or drop that case with a reason in the handover).
I. Desktop: inline `SEC_PAD` overrides `md:px-12 md:py-6` (~1167, 1218, 1232). Drop the dead `md:` classes (phone look unchanged; desktop stays 14px, accepted).
J. `showMoreBtn`, `MORE_BTN` and the year chips: set `fontFamily: 'system-ui, sans-serif'` as the mockup does (`button.more`, `.yc`). Check the spec file for the family first.
K. `NightsCard.matrix.test.tsx:18`: expect the 24-hour text (`Saturday · 20:00` as the page prints it) and feed a time that proves the conversion.

## NOT in this brief
Hero stats label "Nights hosted" (`organiserStats.ts:157`): leave.

## Files
`src/pages/OrganiserProfile.tsx`, `src/modules/profile/{NightsCard,PastHighlights,PastFullList,nightsCardModel}`, their tests, EventRow + its test. More than 5 source files or 400 lines: STOP, say so first.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile src/lib/__tests__/listImpressions` and `tests/integrityControlBytes.test.ts` green; mojibake clean; push; handover `docs/handover/organiser-lower-5-fixes.md` with TAP TABLE (button | destination | prototype/OLD) and honest Verified / Not verified. Do NOT open a PR. Last commit subject must end with the done marker from the ticket.
