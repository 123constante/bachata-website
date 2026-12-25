# Brief: Organiser raffle screens, the approved new look
Brief-version: 2
Branch: claude/raffle-organiser-screens
Lane: careful. Repo 123constante/bachata-website. Base origin/main. One PR. Model: sonnet.
Never merge, approve or apply to production. Stop after the push and report.
Size: 14 files, 850 lines
Design: owner-approved drawing 2026-12-24 at commit 39853deb1 on origin/draw/raffle-job3-timeline; pictures in prototype/raffle-job3/shots (cases 1, 2, 3, 6); made-up data and cases in prototype/raffle-job3/organiser.tsx.

## Goal
Owner clicked "Build this". The organiser screens were drawn on the real app files. Move exactly those files into main. Do not redraw or restyle them. The server half is already live.

## What main lacks
- extends: organiser switch-off has no "Turn off?" sheet -- grep: raffle-series-ask

## Files
- src/modules/organiser/p3/events/raffle/RaffleParts.tsx
- src/modules/organiser/p3/events/raffle/RaffleSheet.tsx
- src/modules/organiser/p3/events/raffle/raffleModel.ts
- src/modules/organiser/p3/r4/R4Raffle.tsx
- src/modules/organiser/p3/r4/R4RaffleV2.tsx
- src/modules/organiser/p3/r4/PastSheets.tsx
- src/modules/organiser/p3/r4/raffleTimeline.css (new)
- src/components/raffles/raffleTimelineFonts.ts (new, only if the files above import it)
- the tests for these files that differ on the drawing branch, plus new tests for "What to build" 2 to 4

## What to build
1. `git checkout origin/draw/raffle-job3-timeline -- <the files above>`. Main has not changed them since. Copy only src. Never copy prototype/, docs/ or knip.json lines.
2. The drawing fed some values from made-up data (dates set by hand, lock reason, party still running, the past-date ticket counts). Check each prop of these screens is wired from a real read in the app (`organiser_raffle_nights_v1` already sends `night_override`, `raffle_on`, the lock, `role`, `can_edit`; `raffle_organiser_came_v1` answers `not_past` while the party runs: show "You can answer when the party has finished."). Name in the PR each value you had to wire.
3. Add `raffle_locked` to `FINAL_REFUSALS` in raffleModel.ts if the drawing has not.
4. "Turn off?" asks whenever a coming, not cancelled date has the raffle on; none = off at once. Dates are written in full ("Friday 1 January"). Screens say "event", not "night", except fixed phrases such as "Pick a night".

## Things that can go wrong (test each)
- Switch saved but the reply is lost: the next read shows the true state.
- A winner is locked while the ask sheet is open: the refusal shows in words.
- Failed "Did they come?" save keeps the choice available and says it did not save.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: organiser pages redirect to sign-in, unchanged.
- No signal: a failed read or save shows the drawn message and changes nothing.
- Reload or Back: state is read again; an open sheet is dropped with nothing saved.
- Second save: buttons are disabled while saving; the same answer twice gives the same result.
- Account type: owner and admin switch; team members see view only, as drawn.
- Off or not loaded: the screen waits for the read; the existing flag behaviour is unchanged.

## Do NOT touch
EventCalendar.tsx and other density-exempt calendar files, src/components/ui/dialog.tsx, src/modules/dancer-app/**, src/modules/event-page/**, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push. PR body has "## Verified on real data" (Shapes surveyed / Checks run / NOT verified) and "## Phone QA" (Sizes checked 390x844 and 320 / Walked / Not verified). Tests green, typecheck clean, `npm run check:mojibake` and `node scripts/check-knip.mjs` pass, the checks CI fails most run before the push.
