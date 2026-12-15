# BRIEF match-selling fix E: font face on the matched sheets, raffle sheet height, ended header line height (flag organiserMatchSelling, flag off in prod)

Size: 4 files, 60 lines

Branch: claude/match-selling-fix-e (new, from main; main already has fix-a to fix-d). One PR. Every change must sit inside flag-on branches only (flags.organiserMatchSelling / matched classes such as tk-sheet). Flag-off output must stay identical. Do not edit people.css, shared screens/Sheet.tsx, r4EventsMatch.css or the Sold sheet. Add handover docs/handover/match-selling-fix-e.md.

INVENTORY first: before editing, write docs/handover/INVENTORY.md listing the sheets and elements touched (price pop-up, raffle sheet, ended header) with file:line cited, GAPs listed, and a coverage count (kept short: three small fixes).

Findings come from an independent side-by-side compare of the live flag-on walk (main 2a2c3d4fc, 390x844) against the frozen mockups.

1. Wrong font face on the price pop-up and the raffle sheet.
   - Measured: the price date line renders at weight 400, not 700. The explanation text is about 9% narrower than the mockup ("This changes" 74px vs 81px), so a line breaks differently. The raffle chips are 2 to 4px wider than the mockup ("Followers" 63 vs 65.5).
   - Hypothesis (verify it in code, do not assume): the sheets are portalled outside the container where Inter Variable is set (`.tix3-se-scroll`), so they fall back to another face. Check the computed font-family of the sheet root, title, body text and chips in code (follow where `font-family` is set for `.tix3-se-scroll`, and where Sheet renders its portal).
   - Fix: set the same font-family (and any related font-feature or letter-spacing the scroll container sets) on the matched sheet roots only: the PriceSheet root and the RaffleSheet root, with flag-on selectors only. Check the Sold sheet already renders right and leave it alone. If the hypothesis is wrong, say so in the handover and fix the real cause with the same flag-on-only rule.
2. Raffle sheet is 4px too tall: its top is at 296 instead of 300 and its title sits 2px too high. The Sheet header has a minimum height of 44 (tap target) but the mockup uses 40. Fix on the raffle sheet's flag-on path only (scoped class or selector). Do not change shared Sheet.tsx for other screens.
3. Ended tickets screen header block is 4px too tall: title to "Tickets" is 31px but should be 28.5px, and "Tickets" to the first card is 19.5px but should be 18.5px. The sub line (`.tix3-se-sub`, in ticketList.css near `.tix3-se-head`) has line-height about 20.25px; it should be about 16.2px. Change only the flag-on ended rules. Do not touch `.tix3-se-hint` (fixed in fix-d).
4. Tests: a CSS-only change needs no unit test; say so in the PR body. If you add a class in JSX, extend the existing raffle or ended test to assert it only appears with the flag on.

Do not touch: the Sold sheet, people.css, r4EventsMatch.css, shared Sheet.tsx, the "Make it live again" alignment (left unfixed on purpose), the reminder box (out), the locked raffle button, the placeholder colour.

PR body must have the exact labels: `## Verified on real data` with `- Shapes surveyed:`, `- Checks run:`, `- NOT verified:`, and `## Phone QA` with `- Sizes checked:`, `- Walked:`, `- Not verified:`.
