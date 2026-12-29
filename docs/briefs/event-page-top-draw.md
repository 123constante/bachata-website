# Brief: Draw: event page top, nav hide, Schedule, About, raffle machine
Brief-version: 2
Branch: claude/event-page-top-draw
Lane: normal, Opus. Repo 123constante/bachata-website. One PR (draft, title starts "draw"; it is NOT merged).
Size: 10 files, 900 lines
Design: https://claude.ai/artifact/M1fJf3wA5FjK7bDk4GhQYA (you may not be able to open it; everything needed is written below)

## Goal
A drawing of the new phone event page on the REAL components with made-up data, so the owner can say "build this". This same branch is built later.

## Inventory first
Before changing anything, write prototype/event-top/INVENTORY.md: every button, link, message, empty, past, cancelled, loading and error state of NavV3Bar, the top blocks of BentoPage, ScheduleBlock, DescriptionBlock and RaffleBlock, with live wording and source line. End it with a coverage count (items listed / items shown in the drawing). Every control the live page has stays.

## What main lacks
- nav row 2 does not hide on scroll -- grep: nv3-hidden

## Files
- src/components/NavV3Bar.tsx
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/bento/blocks/ScheduleBlock.tsx
- src/modules/event-page/bento/blocks/DescriptionBlock.tsx
- src/modules/event-page/bento/blocks/RaffleBlock.tsx
- src/modules/event-page/bento/blocks/RaffleBlock.css
- prototype/event-top/index.html (new)
- prototype/event-top/main.tsx (new)
- prototype/event-top/vite.config.mjs (new)
- prototype/event-top/INVENTORY.md (new)

## What to build
1. Harness. Follow prototype/venue-lookup/ (main.tsx, vite.config.mjs): render the real /event/:id route inside the real site header and footer, window.fetch stubbed with made-up data, flags navV3 and raffle v2 on, `?case=<name>` picks a case and a plain list shows without it. Nothing reaches a server. Made-up names only.
2. Nav (all phone pages): NavV3Bar row 2 (66px) slides away on scroll down (class nv3-hidden); any upward scroll brings it back. It stays at page top, while a menu or search is open, and on pages too short to scroll. Do NOT change the value of --app-header-h. Sticky bars under the header must move with it (a separate offset), leaving no gap and no overlap. No jump while scrolling. Reduced motion: no slide animation.
3. Top blocks: flyer and venue side by side, 232px tall, the whole flyer visible (never cropped). One row under: City, Calendar, Date, Directions, a quarter each, 88px tall. Past or cancelled night: no Calendar or Directions, City and Date stretch across. When the promo box shows, it takes City's place. Everything below keeps today's order.
4. Schedule: one time-ordered list in one font. Row: time on the left (14px bold gold, 62px column), class name 17px bold, small line 12.5px (length, level, room). Groups carry a VERTICAL word CLASSES or PARTY (11px, letter-spacing .18em, gold #d9a441, writing-mode vertical-rl, rotate 180deg) in a 14px left column. No "Organiser says:"; level shown as is; no level = no level text. Teachers under the class name, names tappable, over 2 show "+N" which expands. DJ names tappable in the party row. Time TBC, masterclass, special night, pending teacher, teach-this button, day tabs, rooms and cancelled styling all stay. No "Doors open" row.
5. About: one flowing text, no first sentence split off. Clamp at 5 whole lines (never mid-line), gold outlined full-width 44px "Read more" button that expands in place and becomes "Show less". Under 240 characters: no button. Lists keep line breaks.
6. Raffle: the old "Lucky Reels" machine look (RaffleBlockLegacy in RaffleBlock.tsx + .css) on the CURRENT v2 rules and data (one pool, box per date, winners, past date). Do not switch to the old entry rules. Pulling the handle spins about 2s, then today's entry dialog opens (unchanged); reduced motion opens at once. A sticker points at the handle (red #e23b24, white 2px border, radius 12px, 13px weight 900, rotate 7deg, gentle wobble, pointer-events none) AND the handle half-pulls by itself every 3.5s. Both stop for good after the first pull, and never show to a joined person or with reduced motion. Joined: the machine is replaced by a small "You're in!" strip. Past with winners: still machine, "Won this event", winner chips. WhatsApp down: no handle pull, retry note under the machine. A short "Good luck!" flash after the pull.
7. Cases to draw: normal; long venue name; no venue address; no walk line and no city line; promo code; parking and wheelchair facts present; past; cancelled; paused night; programme of 16 items with 4 rooms, 10 teachers, 3 DJs and day tabs; empty programme; short About; 3500-character About with lists; raffle idle; joined; many winners; past winner; WhatsApp down.
8. Nothing spills sideways at 320 wide. Check every case at 390x844 and 320; screenshots stay local (do not commit them or any walk script). Use explicit px sizes (phone html font-size is about 13.5px).

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, DateBlock.tsx, VenueBlock.tsx and any file not listed under Files unless layout truly needs it (say why in the PR). Another job (claude/courses-make-draw) also changes BentoPage.tsx: keep your BentoPage edit small. No existing comment is deleted or shortened. Use HTML entities, not raw Unicode punctuation, in JSX.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public page, same for everyone; raffle entry dialog unchanged.
- No signal: n/a because no new load or save; today's error screen and hidden-block behaviour stay.
- Reload or Back: page opens with nav row 2 shown, About closed; Back from a teacher profile returns to the page.
- Second save: n/a because no new save.
- Account type: n/a because every account sees the same event page; teach-this button keeps today's rule.
- Off or not loaded: raffle off or no night = block hidden; flyer space held while loading.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); the list of case links and the command to run the drawing; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
Never run `gh api` (it stops on a permission prompt in this repo); read this brief with `git fetch origin brief/event-page-top-draw && git show FETCH_HEAD:docs/briefs/event-page-top-draw.md`.
