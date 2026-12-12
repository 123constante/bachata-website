# BRIEF organiser lower 2/3: past STUBS + month-grouped full list

Size: 4 files, 390 lines.
Brief-version: 2
Branch: `claude/organiser-lower-ticket-wall` (ONE branch, ONE PR for slices 1-3, built one slice at a time; a later slice rebases on the earlier one already pushed). No switch: look-only (owner may veto; FEATURE.md decision 8). Mockup is FROZEN: any difference = ask, never improvise.
Mockup: https://claude.ai/artifact/6FdWHAxFoM7gpBC3TbSUba ; source `docs/design/organiser-lower-fable/lower-fable.html.md` (HTML inside; read it for exact CSS). Plan + decisions 1-15 + done sentences: `docs/design/organiser-lower-fable/FEATURE.md` (read fully). Exact CSS/sizes/text of every case at 390x844: `docs/design/organiser-lower-fable/spec-<case>.md` (cases: big, big-more, big-fulllist, big-sheet, few, pastonly, none, noflyer). BUILD FROM THE SPEC FILES, never from a description. Design registry: public organiser page keeps its dark/cream/gold/Cormorant look.
Live page = `src/pages/OrganiserProfile.tsx` (1391 lines: grep then read slices, never whole), `src/modules/profile/{NightsCard.tsx,PastHighlights.tsx,nightsCardModel.ts}`. Use HTML entities in JSX, never raw Unicode punctuation. Wording is "events" not "nights" for this section. Files over 2 KB: edit via scripts/safe-edit.py per repo CLAUDE.md.
Prototype rule: any tap that leaves the prototype (old page, today screen) = not done; end the handover with a TAP TABLE: button | destination | prototype/OLD; one OLD row = keep building. A prototype element you cannot build: STOP, write it at the top of the handover; never ship a "remaining differences" list as done.
Real-data rule: cite shape counts from docs/design/organiser-lower-fable/FEATURE.md data section; tests are table-driven over shapes Big (20 dates, series + singles), Few (1-3), No flyers, Nothing upcoming, Brand new (see FEATURE grid). Typed input: none in this section.
Slice 1 (ticket card) is already on this branch; fetch and rebase first.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every element, state and tap of the matching mockup cases (spec files) next to the live component and lines it replaces, file:line cited, GAPs listed. Paste the table in the PR body under `## Inventory`. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: live `PastHighlights.tsx`: 84px tiles captioned "d MMM", count 4x ("N nights hosted", this year, "2026 (41)", "See all N nights"), per-year accordion with an 8-row limit. Mockup: 2-column torn stubs (flyer or initials, WEEKDAY, date, venue; no name), the count once as big gold "N events hosted", year chips + "See all events" in one row, full list = month groups newest first, year chip jumps to that year. -- src/modules/profile/PastHighlights.tsx

## Prototype checklist
- [ ] "N events hosted" appears ONCE on the page (big gold); no "this year" duplicate, no "2026 (41)", no "See all N"
- [ ] Past section = 2-col stubs, 6 shown; odd cell stays empty (spec-big.md, spec-pastonly.md)
- [ ] Each stub: flyer/initials, weekday small caps in full, date, venue wrapping, no ellipsis, no name
- [ ] Row: year chips + "See all events" / "Hide the full list" in one row (spec-big.md)
- [ ] Full list (spec-big-fulllist.md): month group headers newest first (London wall-clock month), rows weekday/date/venue, year chip scrolls to that year's first month; flyers lazy, small width
- [ ] Brand new organiser (0 past): section hidden/"Nothing yet" exactly as spec-none.md
- [ ] Heading: "Past events" ("Recently hosted" when past-only)

## Change
Rewrite `PastHighlights.tsx` to the stubs row; add `PastFullList.tsx` (month groups, year chips) driven by a pure helper in `nightsCardModel.ts` that groups by the wall-clock key (formatWallClockLocal of displayStart), never new Date(). Count is capped at 200 by the server: do not change the RPC; keep the number honest ("200" max is a known limit, FEATURE.md). `OrganiserProfile.tsx` wiring is slice 3: here only add the props/exports.

## Failure list (test each)
0, 1, 5, 6, 7, 92, 200 past rows; two years; month boundary at midnight London; no flyer; long venue; stub with no venue; year chip for a year with 1 event.

## Files
`PastHighlights.tsx`, `PastFullList.tsx` (new), `nightsCardModel.ts`, one matrix test. More than 5 files or 400 lines: STOP, say so in the first line of the PR body.

## Done
Same gates as slice 1 (`npm run test:unit -- src/modules/profile`, tsc, mojibake). Update the same PR body.
