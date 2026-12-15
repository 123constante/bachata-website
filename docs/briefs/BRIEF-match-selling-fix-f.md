# BRIEF match-selling fix F: guest list sheet look and the raffle sheet scrim (flag organiserMatchSelling, flag off in prod)

Size: 4 files, 70 lines

Branch: claude/match-selling-fix-f (new, from main; main already has fix-a to fix-e). One PR. Every change must sit inside flag-on branches only (the GuestSelling component is only rendered when flags.organiserMatchSelling is on, see GuestSheet.tsx line 56; the raffle sheet uses the p3-sheet-match class). Flag-off output must stay identical. Do not edit people.css, shared screens/Sheet.tsx, r4EventsMatch.css, the Sold sheet or the PriceSheet. Do not change the global --scrim token. Add handover docs/handover/match-selling-fix-f.md.

INVENTORY first: before editing, write docs/handover/INVENTORY.md listing the sheets and elements touched (guest list main sheet: scrim, title, switch row, three tiles, Done button; raffle sheet scrim) with file:line cited, GAPs listed, and a coverage count (kept short).

Findings come from an independent side-by-side compare of the live flag-on walk (main 084ec8a, 390x844) against the frozen "guests" mockup case. The live guest sheet falls back to default sheet styles, because the main V2Sheet in src/modules/organiser/p3/v2/GuestSelling.tsx (about line 175) gets no match class. The PriceSheet passes className 'pm-sheet tk-sheet' and closeWord 'Close' to V2Sheet when matched; follow that pattern.

1. Guest list main sheet (only the main V2Sheet at the bottom of GuestSelling, not the Names, Places and Prices sub pages). Pass className 'pm-sheet tk-sheet' (add a third class such as 'gs-sheet' for guest-only rules). Then, in a CSS file scoped by those classes (add to v2/tickets-sheet.css or a new small imported file), make these measured values hold:
   - Scrim: rgba(20,8,0,.45) (people.css already does this for .pm-sheet; verify it reaches this sheet).
   - Title "Guest list": weight 700, and about 6.5px lower than live now.
   - The row label "Guest list: On": weight 600.
   - The switch (.swrow .sw): green rgb(23,113,58) when on, 48px wide and 28px tall (live is orange, 43.5 x 25.5). Keep the knob centred and travelling the full width correctly (adjust the ::after size and the translateX).
   - The three tiles (.nh-tiles / .nh-tile in nightHub.css, shared with other screens, so scope them under the new guest class): start 4px higher than live now, each 89.6px tall; number weight 800; the labels Names, Places and Prices weight 700.
   - Done button (.btn.pri): background rgb(29,10,3), white text weight 700, 52px tall, 10px gap above it (live is orange, 50.5px tall, 2.5px gap; people.css line 36 sets .pm-sheet .btn.pri, check why it does not reach and what specificity beats it).
   Verify by reading the computed cascade in code for each point; where a number above conflicts with what the CSS gives, trust the number and make the CSS produce it.
2. Raffle sheet scrim: theme/p3.css line 22 has --scrim rgba(29,10,3,.45) but the mockup is rgba(20,8,0,.45). Change it only for the matched raffle sheet (RaffleSheet.tsx line 78, class p3-sheet-match): find where the scrim element is rendered by shared Sheet.tsx and give it a scoped override that is reachable only when the sheet carries p3-sheet-match (for example --scrim set on a parent selector or a :has() rule on the scrim sibling). If a scoped override cannot be done without touching the shared Sheet.tsx, stop and say so in the handover instead of changing shared code.
3. Tests: CSS-only changes need no unit test; say so in the PR body. For the className added in JSX, extend the existing guest sheet test to assert the class is present with the flag on, and that GuestSheetToday (flag off) has none of it.

Do not touch: the raffle chip widths and price text widths (font rendering difference, accepted), the Sold sheet, people.css, r4EventsMatch.css, shared Sheet.tsx, PriceSheet, the "Make it live again" alignment, the reminder box.

PR body must have the exact labels: `## Verified on real data` with `- Shapes surveyed:`, `- Checks run:`, `- NOT verified:`, and `## Phone QA` with `- Sizes checked:`, `- Walked:`, `- Not verified:`.
