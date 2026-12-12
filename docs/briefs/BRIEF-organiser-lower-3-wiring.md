# BRIEF organiser lower 3/3: wire the page (4 tickets, month dividers, Show more, dates sheet, past)

Size: 3 files, 330 lines.
Brief-version: 2
Branch: `claude/organiser-lower-ticket-wall` (ONE branch, ONE PR for slices 1-3, built one slice at a time; a later slice rebases on the earlier one already pushed). No switch: look-only (owner may veto; FEATURE.md decision 8). Mockup is FROZEN: any difference = ask, never improvise.
Mockup: https://claude.ai/artifact/6FdWHAxFoM7gpBC3TbSUba ; source `docs/design/organiser-lower-fable/lower-fable.html.md` (HTML inside; read it for exact CSS). Plan + decisions 1-15 + done sentences: `docs/design/organiser-lower-fable/FEATURE.md` (read fully). Exact CSS/sizes/text of every case at 390x844: `docs/design/organiser-lower-fable/spec-<case>.md` (cases: big, big-more, big-fulllist, big-sheet, few, pastonly, none, noflyer). BUILD FROM THE SPEC FILES, never from a description. Design registry: public organiser page keeps its dark/cream/gold/Cormorant look.
Live page = `src/pages/OrganiserProfile.tsx` (1391 lines: grep then read slices, never whole), `src/modules/profile/{NightsCard.tsx,PastHighlights.tsx,nightsCardModel.ts}`. Use HTML entities in JSX, never raw Unicode punctuation. Wording is "events" not "nights" for this section. Files over 2 KB: edit via scripts/safe-edit.py per repo CLAUDE.md.
Prototype rule: any tap that leaves the prototype (old page, today screen) = not done; end the handover with a TAP TABLE: button | destination | prototype/OLD; one OLD row = keep building. A prototype element you cannot build: STOP, write it at the top of the handover; never ship a "remaining differences" list as done.
Real-data rule: cite shape counts from docs/design/organiser-lower-fable/FEATURE.md data section; tests are table-driven over shapes Big (20 dates, series + singles), Few (1-3), No flyers, Nothing upcoming, Brand new (see FEATURE grid). Typed input: none in this section.
Slices 1 and 2 are already on this branch; fetch and rebase first.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every element, state and tap of the matching mockup cases (spec files) next to the live component and lines it replaces, file:line cited, GAPs listed. Paste the table in the PR body under `## Inventory`. End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: `OrganiserProfile.tsx` shows 3 plain cards (UPCOMING_VISIBLE=3 at ~line 309/1245), no month dividers, "Next nights" wording, old past block with per-year accordion (~1290-1340), old series dates sheet look. -- src/pages/OrganiserProfile.tsx

## Prototype checklist
- [ ] "Next events" heading + month divider "December 2026" (16px w600 gold) before each month's tickets (spec-big.md)
- [ ] 4 tickets visible, then "Show more events"/"Show fewer" (spec-big-more.md); button hidden at 4 or FEWER TICKETS (a series eats the 20-date cap: count TICKETS after groupByEventId, not dates) (FEATURE decision 12)
- [ ] Cap line "Showing the next 20 events" unchanged in meaning
- [ ] Dates sheet (existing `openSeriesEventId` sheet) restyled to spec-big-sheet.md: poster, "N DATES", name, venue, rows weekday/date + chip + "View event ›"; scrolls inside; close returns to page
- [ ] Past section wired to slice 2 components; old per-year accordion (PAST_YEARS_VISIBLE, PAST_ROWS_PER_YEAR code) deleted
- [ ] few / pastonly / none / noflyer cases match their spec files; empty line "No dates announced." + Browse events kept
- [ ] Create-event slot (`eip?.slot`) stays where it is; FeedErrorLine + retry kept; existing scroll restore untouched
- [ ] Back re-collapses Show more / full list: accepted (FEATURE decision 14)

## Failure list (test each)
Big (8 tickets from 20 dates); series eats dates -> <=4 tickets no button; 1/2/3 dates; nothing upcoming; past-only; brand new; feed error; owner (eip) view; tap ticket -> same event URL; series ticket -> sheet -> date -> event; month grouping across a year end.

## Files
`src/pages/OrganiserProfile.tsx`, a new matrix test `OrganiserProfile.lowerSection.test.tsx`, existing tests that assert 3 visible / old wording. More than 5 files or 400 lines: STOP, say so first line of the PR body.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile` green; mojibake clean; mark PR ready; PR body filled in place incl. the TAP TABLE and `## Phone QA` (390x844, 360, 430), `## Verified on real data` and an honest `## Not verified`. Removal rule: grep for the old visible words ("Next nights", "Past nights", "nights hosted") and say what is left and why.
