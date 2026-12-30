# Brief: Flyer inbox: full mockup from the accepted drawing
Brief-version: 2
Branch: feat/flyer-inbox-draw
Lane: normal, Sonnet. Repo 123constante/bachata-website. No PR to main: this branch is a drawing.
Size: 10 files, 1500 lines
Design: https://claude.ai/artifact/5Ei2wbHsoq4fBTEj9B6zwB (the same page is committed on this branch at prototype/flyer-inbox/reference.html)

## Goal
Rebuild the flyer inbox mockup on the existing branch so it matches the drawing the owner accepted. Screens are built from the app's real parts, with the real site header and footer, and made-up data.

## What main lacks
- The inbox cards for two pictures, several events, words only and organiser pick -- grep: FlyerInboxSeveralCard

## Files
- src/modules/organiser/p3/new/CreateFlow.tsx
- prototype/flyer-inbox/screens/flyer-inbox/NewSituations.tsx (new)

The CreateFlow.tsx line is for reading and importing only: do not edit it. You may also edit every existing file under prototype/flyer-inbox/ on this branch (main.tsx, build.mjs, vite.config.mjs, index.html, screens/flyer-inbox/*) and add files there. This overrides the "any file not listed" line below, for that folder only.

## What to build
1. Read prototype/flyer-inbox/reference.html: every button at the top is one case, and the notes under the phone say what changed. It replaces the first drawing now in screens/. Match its layout, order, wording and states, using the app's real buttons, sheets, type and colours (cream, black, red app theme) instead of its hand-written CSS.
2. Screen files only show things. All made-up data stays in data.ts. That exact screen file moves into the app later, so no prototype-only code inside it.
3. Every case in the reference, including all the "NEW:" ones, is a case in cases.json and reachable from the prototype page: inbox, first time, the two share landings, every card kind, 2 pictures, 3 events on a poster, words only, off until, date not listed, organiser and guest, monthly or course.
4. Owner decisions: 2 pictures shared together are one card with a "These are 2 separate flyers" button. Words-only messages become a card. Monthly, course and festival flyers open today's create screens (draw the card with the "Open and check it" button only). No ticket link field anywhere.
5. Typed input and ticks survive Back and reload inside the prototype.
6. Phone width 390 is the target; nothing spills sideways at 320.

## Prototype checklist
- [ ] Inbox list: urgent first, one-tap row save, add a flyer button
- [ ] First time / add to home screen
- [ ] Share landing and Instagram screenshot steps
- [ ] Cards: new picture, changes, cancelled, moved, many dates, new event, not sure, could not read, tickets sold
- [ ] NEW cards: 2 pictures, 3 events, words only, off until, date not listed, organiser and guest, monthly or course
- [ ] Every button and link has a destination inside the prototype
Rule: end your report with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, anything under src/ or app/, any other file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because this is a prototype with made-up data and no sign-in.
- No signal: n/a because nothing is fetched or saved.
- Reload or Back: ticks and typed words are kept in the prototype.
- Second save: n/a because nothing saves.
- Account type: n/a because there is no account in the prototype.
- Off or not loaded: the "could not read" card is drawn; nothing else loads.

## Done when
One push to feat/flyer-inbox-draw. The report lists every case in cases.json against the reference buttons, and the tap table. The prototype builds (node prototype/flyer-inbox/build.mjs or as that script documents) and no existing CI check you can run fails. Last commit subject ends with the [worker-done ...] marker.
