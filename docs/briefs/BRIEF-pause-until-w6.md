# BRIEF: Pause until a date, Website slice W6 (paused card width to mockup v5)

Brief-version: 1
Size: 2 files, 40 lines
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (mockup v5, screen G paused card). Owner click 2026-12-16: fix LIVE to the mockup.
Repo: 123constante/bachata-website. Base: origin/main (aadb426e5 or newer). New branch claude/pause-until-w6, one PR. Stop after the push and report. Never merge or approve.

FIRST write docs/handover/pause-until-w6-INVENTORY.md: every state of the paused card (date, no date, kept, busy, failure) and every wrapper that sets its x/width, file:line cited, GAPs listed, ending with a coverage count.

PROBLEM (measured on the Dell at 390x844, flag pauseUntil on): the paused card (src/modules/organiser/p3/v2/PausedCard.tsx, section.pu-paused, css in eventStatus.css line ~94) is 16px narrower on each side than the mockup. Live buttons 292px wide at x=49; mockup 324px wide at x=33. Live inner text 262px; mockup 294px. So the card section must be 356px wide at x=17 (16px padding + 1px border give 324px buttons at x=33). Text, fonts, weights and colours already match: do NOT change them.

BUILD behind the EXISTING switch flags.pauseUntil (flag OFF = byte-for-byte today; the card only renders with the flag on). No new switch.
1. Find why the card is inset an extra 16px (the `.grp` wrapper in PausedCard and/or the EveryBody parent padding). Fix with a rule scoped to the paused card only; do NOT change .grp or EveryBody layout for other cards.
2. Other Every-tab cards keep their x and width: say so in the handover.
3. Existing PausedCard tests keep passing; add one test pinning the scoped rule/class. Handover docs/handover/pause-until-w6.md with Verified / Not verified (you cannot walk: say so).

## Files
- src/modules/organiser/p3/v2/PausedCard.tsx
- src/modules/organiser/p3/v2/eventStatus.css
