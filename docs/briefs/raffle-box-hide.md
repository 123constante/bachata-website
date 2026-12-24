# Brief: No raffle box on an event whose raffle is off
Brief-version: 2
Branch: claude/raffle-box-hide
Lane: careful. Repo 123constante/bachata-website. Base origin/main. One PR. Model: sonnet.
Never merge, approve or apply to production. Stop after the push and report.
Size: 5 files, 220 lines
Design: owner click "Build this: remove it" 2026-12-24 (https://claude.ai/artifact/J7djvxYi8osjaa5XX64zir): the box is removed; nothing new is drawn.

## Goal
Owner: "On events that do not have raffles then the raffle feature should not appear on their event page." Weekly event pages (bento raffle tile) and festival pages (raffle band): switch off means no raffle box at all. Switch on stays exactly as today.

## What main lacks
- changes: the event page asks whether this event's raffle switch is on -- grep: raffle_event_is_on_v1

## Files
- src/hooks/useRaffleSwitch.ts (new)
- src/hooks/__tests__/useRaffleSwitch.test.ts (new)
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/sections/FestivalRaffleSection.tsx
- one test file covering the two hides (new or an existing BentoPage / raffle test)

## Facts already proven (do not re-derive)
- New database function `raffle_event_is_on_v1(p_event_id uuid, p_occurrence_id uuid default null) returns boolean`, anon-callable. It ships from the admin repo in a separate job and may not be live yet: a call error must leave the page as it is today. Call it the way other not-yet-typed RPCs are called here; do not edit generated types.
- Bento: `BentoPage.tsx` builds a `hiddenBlocks` set (search `hidden.add('raffle')`); the packer skips hidden blocks. With `flags.raffleV2` on, the tile is `RaffleBoardTile`, which today always shows.
- Festival: `FestivalRaffleSection` is mounted by `src/pages/FestivalDetail.tsx` with the public event id only.

## What to build
1. `useRaffleSwitch(eventId, occurrenceId)` returns `'loading' | 'on' | 'off' | 'error'`. Use react-query like the neighbouring read hooks; key on both ids.
2. Bento: pass the date the page is showing. Hide the raffle block while `'loading'` or `'off'`; show as today on `'on'` or `'error'`. Keep the existing cancelled and ended hides. The raffle v2 flag-off path keeps its current rule too.
3. Festival: call the hook with the event id; render nothing while `'loading'` or `'off'`.
4. Do not change `RaffleBlock.tsx`, any copy, any style, the home screen or the /raffles page.

## Tests
Hook: true gives on, false gives off, RPC error gives error. Page: switch off hides the raffle block / band; on shows it; error shows it; loading hides it. Show in the PR body that the off case fails without the change.

## Do NOT touch
EventCalendar.tsx, calendar files, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*, generated types, any file not listed under Files.

## Six situations (build and test each line that is not n/a)
- Signed out: the read is public; the page is the same signed out (tests run signed out).
- No signal: error state shows the box as today, which has its own "Try again".
- Reload or Back: the read is made again; a cached answer is replaced by the newer one.
- Second save: n/a because nothing is written.
- Account type: n/a because every visitor gets the same answer.
- Off or not loaded: off and loading show no box; error (function not live yet) shows today's page.

## Done when
One push; PR body has the checks run, what was NOT verified, sections "## Verified" and "## Not verified", the per-job CI table, and a "## Phone QA" line (390x844 and 320 wide: the grid with the block hidden has no hole or sideways spill, or NOT RUN with the reason); tests green; last commit subject ends with the [worker-done ...] marker.
