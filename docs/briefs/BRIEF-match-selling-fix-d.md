# BRIEF match-selling fix D: four small look fixes (flag organiserMatchSelling, flag off in prod)

Size: 5 files, 80 lines

Branch: claude/match-selling-fix-d (new, from main). One PR. Every change must sit inside flag-on branches only (flags.organiserMatchSelling / p.matchSelling / matched classes). Flag-off output must stay identical. Do not edit people.css. Do not change price logic. Add handover docs/handover/match-selling-fix-d.md.

INVENTORY first: before editing, write docs/handover/INVENTORY.md listing every field, state and option of the four spots below from the admin app, the current Website and the public page, with file:line cited and GAPs listed, and end it with a coverage count (kept short: these are four small fixes).

Findings come from an independent side-by-side compare of the live flag-on screens against the frozen mockups at 390x844.

1. Ended screen (src/modules/organiser/p3/tickets3/ticketList.css and TicketList sell-ended row):
   - `.tix3-se-hint` (ticketList.css near line 83) needs `line-height: 20.25px` so the box is 60.5px tall (three lines of 20.25px).
   - The ticket name and the "Ended" tag render joined ("EarlyEnded"). Put a space between them and give the tag a left margin of 6px (about 10.5px visual gap).
2. Raffle sheet (src/modules/organiser/p3/events/raffle/RaffleSheet.tsx near line 16): the title uses the long day label (night.dayLabel). Use the short form "Fri 18 Dec" through the existing shortDay() helper (three-letter month, "Sep" not "Sept"). Matched (flag-on) path only. The bottom "Message us to cancel" line is owner-approved: leave it.
3. Price pop-up (v2/PriceSheet.tsx near line 220; v2/tickets-sheet.css lines 5 and 9):
   - The date line renders at regular weight even though it is a `<b>` and a 700 rule exists. Find the overriding rule (check the computed style, likely a more specific `.ev2-sheet ... b` or `font-weight` reset in people.css or a sheet base class) and win it with a scoped selector inside tickets-sheet.css, so the date line is 700.
   - The gap between the last input and the "Publish change" button is 20px; the spec is 10px. The `.btn` top margin of 10px from people.css:35 stacks with the grid gap. Zero the margin on `.btn.pri` inside the matched tickets sheet only, in tickets-sheet.css.
4. Tests: add or extend a test for the shortDay title in the raffle sheet and the ended-tag spacing. A CSS-only change needs no unit test; say so in the PR body.

Do not touch: Sold sheet, people.css, r4EventsMatch.css, the "Make it live again" alignment (left unfixed on purpose).

PR body must have the exact labels: `## Verified on real data` with `- Shapes surveyed:`, `- Checks run:`, `- NOT verified:`, and `## Phone QA` with `- Sizes checked:`, `- Walked:`, `- Not verified:`.
