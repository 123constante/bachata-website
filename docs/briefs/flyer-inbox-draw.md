# Brief: Draw the flyer inbox screens
Brief-version: 2
Branch: feat/flyer-inbox-draw
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 10 files, about 900 lines
Design: this brief is the spec; it IS the first drawing. Card tick table pick "Table" (columns Now | Flyer | Use, nothing ticked at the start).

## Goal
Draw the admin-only "Flyer inbox" (share a flyer from an Android phone, check a card, save) on the real app parts with made-up data, so the owner can tap through it and say "build this". Prototype folder only; no app code outside it, no database.

## What main lacks
- a drawing of the flyer inbox screens with made-up data -- grep: prototype/flyer-inbox

## Files
- prototype/flyer-inbox/build.mjs (new)
- prototype/flyer-inbox/vite.config.mjs (new)
- prototype/flyer-inbox/index.html (new)
- prototype/flyer-inbox/main.tsx (new)
- prototype/flyer-inbox/screens/flyer-inbox/Inbox.tsx (new)
- prototype/flyer-inbox/screens/flyer-inbox/ShareLanding.tsx (new)
- prototype/flyer-inbox/screens/flyer-inbox/Card.tsx (new)
- prototype/flyer-inbox/screens/flyer-inbox/AddToHome.tsx (new)
- prototype/flyer-inbox/screens/flyer-inbox/data.ts (new)
- prototype/flyer-inbox/screens/flyer-inbox/cases.json (new)

## What to build
1. Same prototype setup as `prototype/admin-create/` (build.mjs writes `<outDir>/page.html`, self-contained; adapt title and description). A picker at the top switches cases (`cases.json`). Screens only show things; all made-up data is in `data.ts`, so the same screen files can later move into `src/modules/organiser/flyer-inbox/`. Mark data as example.
2. Real site header and footer around every screen, and the live signed-in app theme, buttons and cards (import real components and CSS; never invent colours). One shared style across all screens. Plain warm words. Works at 390x844, nothing spills sideways at 320.
3. Screens and cases:
   - ShareLanding: "Saved, reading" (one picture); several pictures (max 10, one card each); only a link arrived (Instagram): "send a screenshot", no card; signed out (held on phone, sign in); no signal (held, sends later); failed; "already here".
   - Inbox: title "Flyer inbox", "3 to check" list, newest first, card shows flyer thumbnail and state (reading, ready, could not read it); empty; 100+ (load more); date passed (dimmed); cancelled (badge); loading; error; no access; add-a-flyer button (pick picture, or paste on PC). Stuck reading over 3 minutes: Try again.
   - Card, new art: flyer, matched night, weekly night asks "Every week" or "Only this date" (neither pre-picked), own-picture dates never replaced unless ticked; unsure match picks nothing, shows search.
   - Card, something changed: table Now | Flyer | Use with the part of the flyer beside it, nothing ticked, one save, that date only. Fields: time, venue, people/guest, price, name, description. Venue or time save asks who gets emailed. Flyer says cancelled or moved: offer cancel or move. Nothing differs: art only.
   - Card, several dates: one row per date with its guest and a tick (up to 31; past and cancelled unticked), one save.
   - Card, new event: ready draft, unsure fields marked "check this", "Go live"; date passed: no Go live; unknown venue: pick or add.
   - Every card: Bin; after save "Done" with a link to fix it in the editor, then the next card; back returns to the list at the same place.
   - AddToHome: one step telling an Android user to add the inbox to the home screen.
4. Never show a ticket link anywhere. City comes from the venue, never typed. No alerts, no emails about the inbox.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: drawn case only (held on the phone, sign in, then uploads).
- No signal: drawn case only (held, sends later).
- Reload or Back: in the drawing, ticks and typed words stay when switching between list and card.
- Second save: drawn case only ("already saved").
- Account type: drawn "no access" case for anyone not admin.
- Off or not loaded: drawn "fill by hand" card when the reader is switched off.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
