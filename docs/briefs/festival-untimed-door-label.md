# Brief: untimed festival, /t door page from day 2 (P891)
Brief-version: 2
Branch: claude/festival-untimed-door-label
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 200 lines
Design: none (logic fix); no new screen, the existing door page shows the right night

## Goal
A festival that stores only its first and last day shows the right night label on the /t door page on every festival day, not only day 1.

## What main lacks
- the door page keeps an untimed festival's night open until its last day -- grep: untimedFestivalDoorNight

## Files
- src/modules/ticket-link/TicketLinkPage.tsx
- src/lib/doorNight.ts
- src/modules/ticket-link/__tests__/ticketLink.matrix.test.tsx
- src/modules/ticket-link/__tests__/untimedFestivalDoorNight.test.ts (new)

## What to build
1. Trace the bug. `isDoorNightOver` ends a date with no time after 24 hours, so from day 2 of an untimed festival `coming` in `TicketLinkPage.tsx` is empty and the night label is blank for a ticket with no night of its own. The same test also drives `otherNight` and `notYet`; check each use.
2. The page's date rows may carry no festival flag or last day. Find where the last day comes from (the workspace read, the programme days) and use real data. If the website cannot get it without a server change, make no guess: stop, push what is safe and say exactly what the server must return.
3. Fix it once in the shared door-night rule if every caller of `isDoorNightOver` benefits; grep all callers first. Timed dates and non-festival events behave exactly as today.
4. Also check the public event page: does the website itself hide or close the "Going" button or the guest list join form after day 1 of an untimed festival? If it does, report file and line in the PR body. Do not fix it here (the server side is another worker's job).
5. Tests: day 1, a middle day, the last day, the day after the last, for untimed; one timed case unchanged.

## Do NOT touch
supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: unchanged; the signed-out door page shows what it shows today
- No signal: unchanged error state; nothing typed on this page
- Reload or Back: the label is worked out on each load from server data
- Second save: n/a because this change saves nothing
- Account type: door staff, organiser, buyer and stranger see the same as today apart from the night label and state
- Off or not loaded: while dates are not loaded no night label is shown, as today

## Done when
One push; PR body lists the checks run and what was NOT verified; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
