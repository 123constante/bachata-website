# BRIEF organiser lower 1/3: upcoming TICKET card + model helpers

Size: 4 files, 380 lines.
Brief-version: 2
Branch: `claude/organiser-lower-ticket-wall` (ONE branch, ONE PR for slices 1-3, built one slice at a time; a later slice rebases on the earlier one already pushed). No switch: look-only (owner may veto; FEATURE.md decision 8). Mockup is FROZEN: any difference = ask, never improvise.
Mockup: https://claude.ai/artifact/6FdWHAxFoM7gpBC3TbSUba ; source `docs/design/organiser-lower-fable/lower-fable.html.md` (HTML inside; read it for exact CSS). Plan + decisions 1-15 + done sentences: `docs/design/organiser-lower-fable/FEATURE.md` (read fully). Exact CSS/sizes/text of every case at 390x844: `docs/design/organiser-lower-fable/spec-<case>.md` (cases: big, big-more, big-fulllist, big-sheet, few, pastonly, none, noflyer). BUILD FROM THE SPEC FILES, never from a description. Design registry: public organiser page keeps its dark/cream/gold/Cormorant look.
Live page = `src/pages/OrganiserProfile.tsx` (1391 lines: grep then read slices, never whole), `src/modules/profile/{NightsCard.tsx,PastHighlights.tsx,nightsCardModel.ts}`. Use HTML entities in JSX, never raw Unicode punctuation. Wording is "events" not "nights" for this section. Files over 2 KB: edit via scripts/safe-edit.py per repo CLAUDE.md.
Prototype rule: any tap that leaves the prototype (old page, today screen) = not done; end the handover with a TAP TABLE: button | destination | prototype/OLD; one OLD row = keep building. A prototype element you cannot build: STOP, write it at the top of the handover; never ship a "remaining differences" list as done.
Real-data rule: cite shape counts from docs/design/organiser-lower-fable/FEATURE.md data section; tests are table-driven over shapes Big (20 dates, series + singles), Few (1-3), No flyers, Nothing upcoming, Brand new (see FEATURE grid). Typed input: none in this section.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every element, state and tap of the matching mockup cases (spec files) next to the live component and lines it replaces, file:line cited, GAPs listed. Paste the table in the PR body under `## Inventory`. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: live `NightsCard.tsx` is a 50%-flyer card with the countdown chip on the flyer. Mockup: horizontal TICKET (gold date stub left, perforation notches, weekday + chip on one line, name, venue on its own line wrapping, "View event" or "N dates" pill + "See dates", small flyer right; series = stacked ticket behind; soonest ticket has FILLED gold stub, all others outlined). -- src/modules/profile/NightsCard.tsx

## Prototype checklist
- [ ] Ticket 362 wide, radius 14, 1px gold 26% border, 108 min height; stub 65 wide (day 38px/34 w600 #1a1208 on gold, month 10.5px w800 uppercase ls 1.68) - exact values in spec-big.md
- [ ] Weekday 11px w800 uppercase gold + chip BESIDE it (never on the flyer); soonest chip filled gold, others outlined
- [ ] Name 19px w700, wraps (overflow-wrap anywhere), dir="auto"; venue 12.5px own line, wraps, never ellipsis, no city
- [ ] Singles: time after weekday (singles only), "View event ›"; series: "N dates" pill + "See dates ›", stacked back layer
- [ ] Flyer 56px right, rounded; missing flyer = gradient + initials (spec-noflyer.md); loading=lazy
- [ ] Whole ticket is ONE tap target >= 44px: single -> same event URL as today; series -> onClick (opens existing dates sheet)
- [ ] Only the soonest ticket gets the filled stub (decision 9)

## Change
Rewrite `NightsCard.tsx` to the ticket (keep its prop names where possible so `OrganiserProfile.tsx` call sites keep compiling; add `isSoonest`). Add pure helpers to `nightsCardModel.ts`: ticket date parts (day, month, weekday) from the SAME wall-clock key the page uses today (`formatWallClockLocal` of displayStart), never new Date(); venue line without city (series: first date's venue). Do not touch `OrganiserProfile.tsx` in this slice except what is needed to compile.

## Failure list (test each, name in PR body)
midnight-London event shows the right day; very long name; RTL name; emoji name; no flyer; no venue; series with 3 dates; single with and without time; soonest vs not; chip text unchanged (`countdownChip`).

## Files
`NightsCard.tsx`, `nightsCardModel.ts`, `nightsCardModel.test.ts` (extend), `NightsCard.matrix.test.tsx` (new). More than 5 files or 400 lines: STOP and say so in the first line of the PR body.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npm run test:unit -- src/modules/profile` green; `npm run check:mojibake` clean. PR body: `## Verified`, `## Not verified`, `## Verified on real data`, `## Phone QA` (390x844, 360, 430; say what you could not walk). Draft PR; slices 2 and 3 follow on the same branch.
