# BRIEF: Pause until a date, Website slice W7 (paused public page: hero date tile shows the back-on date)

Brief-version: 1
Size: 4 files, 160 lines
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (mockup v6, screen E "Public" for the tile). Owner click 2026-12-16: the date tile on a paused event page shows the back-on date, not the last past night. Spec files: docs/briefs/pause-until-app/spec/public.json (new tile) and change-date.json (reference only, no code change for it).
Repo: 123constante/bachata-website. Base: origin/main (4433e0c51 or newer). New branch claude/pause-until-w7, one PR. Stop after the push and report. Never merge or approve.

FIRST write docs/handover/pause-until-w7-INVENTORY.md: every place the paused public page shows a date (hero tile, dates block, banner, meta tags, calendar links), file:line cited, which are in scope, GAPs listed, ending with a coverage count.

PROBLEM: on a paused series the hero date tile (src/modules/event-page/bento/blocks/DateBlock.tsx, rendered from src/modules/event-page/bento/BentoPage.tsx near the `<DateBlock occurrence={occurrence}` call) shows the last past night (for example WEDNESDAY 9 DECEMBER) while the banner above says "Back on Wed 20 Jan 2027." The two disagree. The tile must show the back-on date.

BUILD behind the EXISTING switch flags.pauseUntil (flag OFF = byte-for-byte today). No new switch.
1. When flags.pauseUntil is on AND the page is paused AND page.backOn is a valid date that is today or later (London date, use the existing londonDate helpers, never new Date() local parsing), the tile shows that date: weekday, day, month in the same three lines and styles as today (see public.json: 9px/700 weekday, 22px/900 day, 10px/700 month, centred). Example 2027-01-20 shows WEDNESDAY / 20 / JANUARY.
2. Paused with no back-on date, flag off, or back-on in the past: the tile keeps today's behaviour exactly. Do not dim or strike it.
3. Pass the date in as a small prop on DateBlock (or a derived occurrence-like value); do not change buildDateLabel for other callers. Keep the multi-day and cancelled paths unchanged.
4. Add tests: paused with date (flag on) shows the back-on tile; flag off shows the last night; paused with no date; back-on in the past; a BST case (back-on 2026-07-01 must not shift a day) and a winter case. Also add a BST test for backOnLongLabel if none exists.
5. BANNER WEIGHT: the owner saw the banner heading "On hiatus · PAUSED" at normal weight on the live page although src/modules/event-page/bento/EventPausedBanner.tsx has `font-bold`. Read the CSS (src/index.css, tailwind config, any `font-synthesis`, `[role=status]` or font-weight reset, and which font files ship) and find whether something overrides it. If a real cause is found in source, fix it with a rule scoped to this banner; if source shows nothing, change nothing and write the finding under Not verified (the Dell walk will measure the computed weight).
6. Change-date sheet (mockup screen K): owner accepted the live look as it is. Make NO code change for it.

Handover docs/handover/pause-until-w7.md with Verified / Not verified (you cannot walk: say so).

## Files
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/bento/blocks/DateBlock.tsx
- src/modules/event-page/bento/blocks/DateBlock.pausedBackOn.test.tsx
- src/modules/event-page/bento/EventPausedBanner.tsx (only if item 5 finds a real cause)
