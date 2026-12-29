# Brief: Event page top: build the approved drawing
Brief-version: 2
Branch: claude/event-page-top-draw
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR (the existing draft #3869; mark it ready and rewrite its title and body).
Size: 14 files, 900 lines
Design: the frozen drawing on this branch (f9f48ccc7), folder prototype/event-top (INVENTORY.md lists view to app file). Real app parts, made-up data. The build matches it exactly.

## Goal
Move the owner-approved drawn views into the app. Phone nav row 2 hides on scroll. Look-only: no new saves, no SQL, no switch.

## What main lacks
- Phone nav row 2 does not hide when you scroll down -- grep: nv3-hidden
- extends: top blocks, About, Schedule and raffle machine still show the old look -- grep: ScheduleBlock

## Files
- src/components/NavV3Bar.tsx
- src/modules/event-page/bento/EventTopBoxes.tsx
- src/modules/event-page/bento/blocks/DescriptionBlock.tsx
- src/modules/event-page/bento/blocks/ScheduleBlock.tsx
- src/modules/event-page/bento/blocks/schedule/PersonChip.tsx
- src/modules/event-page/bento/blocks/RaffleBlock.tsx
- src/modules/event-page/bento/blocks/RaffleBlock.css
- src/pages/seo/weekendPosterCss.ts
- src/index.css
- src/modules/event-page/bento/blocks/__tests__/scheduleLevelLabels.test.tsx
- src/modules/event-page/bento/blocks/__tests__/RaffleBlock.tileSheet.test.tsx
- src/modules/event-page/bento/blocks/__tests__/RaffleBlock.winnersWall.test.tsx
- src/modules/event-page/bento/__tests__/courseBooking.test.tsx
- src/hooks/__tests__/useRaffleEventBox.test.tsx
Plus one new test (name it after what it checks) for the About text in server HTML, and any test or e2e spec that fails only because of the new look.

## What to build
1. COPY each file in prototype/event-top/views over its app file with `cp` (table in INVENTORY.md; PersonChip.tsx goes to blocks/schedule/PersonChip.tsx). Do not rewrite or retype them; small additions only (lint, types, an export a test needs). A script refuses a rewrite. Do not copy stubs/, data.ts or the vite files.
2. Nav follow-up (the drawn NavV3Bar already hides row 2 and moves `.sticky[class*="--app-header-h"]` and `.vl-pinned`): the weekend page day bar (`.wkp .rail` in weekendPosterCss.ts) must move up with it, and so must the fixed 106px phone heights in src/index.css that the status screen uses, so no 66px gap shows. Check the Venues pinned strip JS (`headerHeight` in VenuesScreen.tsx) while row 2 is hidden; report if it needs a change instead of editing it.
3. Behaviour that must hold: every schedule item, teacher and DJ shown today is still shown and each profile link works; About never cuts mid-line, "Read more" reveals the whole text, and the FULL About text is in the server HTML (new test); pulling the raffle handle opens today's entry dialog after the spin (at once with reduced motion); entry rules and limits unchanged; typed input is never lost.
4. Update the listed tests to the new behaviour. Do not delete an assertion without replacing what it guarded. Festivals render FestivalDetail and only get the nav change. Courses with several dates keep the Classes card.
5. Check: the drawing still builds (`npx vite build --config prototype/event-top/vite.config.mjs` with OUT set) after the move, or delete only the now-duplicate swap lines so it does. 390 wide matches the drawing; nothing spills sideways at 320.

## Prototype checklist
- [ ] Nav row 2: hides on scroll down, any scroll up returns it, stays at page top and while menu or search is open
- [ ] Flyer beside venue, 232px, whole flyer shows; tap flyer and tap venue
- [ ] Box row: City, Date, Calendar, Directions; each tap. Past or cancelled: City and Date stretch. Promo box takes City's place, code copies
- [ ] About: one flowing text, clean cut, gold "Read more" / "Show less"
- [ ] Schedule: CLASSES and PARTY gold frames with label pills; time beside class name; teachers and DJs with pictures and labels, two per line; long name on its own line; profile taps; teach-this button; day tabs
- [ ] Raffle: Lucky Reels machine; sticker and handle half-pull until first pull; pull opens entry dialog; "You're in!" strip; past winners; WhatsApp-down note
- [ ] Course page: "a free class" words; Classes card with several dates
Rule: end with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed above.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public page, everything shows as drawn; raffle entry works as today.
- No signal: unchanged from live; schedule load failure shows as empty as today; raffle retry note and no handle pull when the WhatsApp check is down.
- Reload or Back: nav row 2 shows at page top; a joined person still sees "You're in!" after reload; Back closes the entry dialog as today.
- Second save: n/a because no new save; the existing raffle join stays idempotent and the handle stops after the first pull.
- Account type: same for visitor, dancer and organiser; the teach-this button still shows to the people who see it today.
- Off or not loaded: raffle hidden when off or not loaded, as today; About hidden when empty; no flyer keeps today's fallback with its space held.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.

Shapes already surveyed (2026-12-29, use them in the PR block): 1,300 upcoming nights: programme max 16 items; 153 with up to 4 rooms; 1,977 of 3,113 classes no level; 2,013 no teacher, max 10 per class; DJs max 3; About 200-3,574 chars, 1,248 with lists; raffle on 806. Next 30 days: 98 nights, 91 About over 400 chars, 6 programmes over 8 items, 15 multi-room, 1 multi-day, 174 named people, 7 without photo.
