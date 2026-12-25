# Public raffle screens in the approved look (handover)

Brief: `docs/briefs/raffle-public-screens.md` on `brief/raffle-public-screens` (blob ce99da7). Branch `claude/raffle-public-screens`. Ticket dt_0c17a30309b8.

## Done

- The drawing's screens (event box, entry, festival box, /raffles) are in the app, unchanged in look.
- `src/hooks/useRaffleEventBox.ts` reads `raffle_event_box_v1` for the date being viewed. Off or failed = no box.
  A failed re-read keeps the last answer, so an open entry screen and its number stay.
- A past date shows its own winners or nothing. Over 60 days away shows the far line.
- The last entry (`bcal_raffle_pool_entry`: pool id and session id) stays on the phone until WhatsApp's answer is known.
  One check (`useRaffleUnreachable`) serves the event page, the festival box and /raffles. The key is on the sign-out list.
- `raffle-box` is in `PUBLIC_QUERY_ROOTS` (PR #3624 is on main) in place of `raffle-switch`, which nothing uses now.
- `useRaffleSwitch.ts` and its test are deleted; the cases live on in `useRaffleEventBox.test.tsx`.

## Differences from the brief

- `raffleCountdown.ts` is kept: the drawing only trimmed it, and the old tile still imports it.
- The public board is still read for "Recent winners" and "Dancers in the draw" only: the per-date read has neither.
  If the board fails the box stays, without them.
- `FestivalDetail.tsx` was not on the file list, so the festival box finds its date from the page's own cached snapshot
  query. On /festival/<slug> (not /event/<slug>) that is one extra read.
- The old tile (raffle v2 flag off) is now gated by the same read, so a failed read hides it too.
- The drawing-only `preview` prop on `RaffleEntryDialog` was removed.

## Left / for the owner

- "Cancel" on the "Sending your WhatsApp confirmation" screen counts the person as entered (the entry is already saved).
  That is the approved drawing and today's behaviour on close; "Close" would be a truer word.
- An unreachable number on a festival page is explained inside the entry screen, not in the box: no such state was drawn.
- Next release: old dialog branch, old raffle styles.

## Checks

- tsc run on the final tree (`npm run typecheck`): 0 errors in branch files. `npx tsc --noEmit -p .` checks no files here.
- Unit: 43162 passed, 17 failed: `eventViewCompat`, `latestEvents`, `occurrenceProgram`, `publicEventPageLineup` (contract, network
  blocked in the sandbox) and `integrityCouldNotRun`. The drawing's report lists the same five files as red on a clean main.
- Pass: knip, mojibake, dancer-area isolation, legacy tables, legacy program RPCs, integrity.
- Same red output as main: `check:images` strict, `lint:architecture`.
- Phone spec, raffle field: passes with raffle v2 on and off. The "Contact details sheet" test in that file fails here, and on main too.
- Walk: 24 of 24 at 390x844 and 320x640.
- Not verified: Vercel preview, bundle / first-load / chunk-cycle / lazy-css checks (red on main in this sandbox too), a real phone.

## PR body for #3626

Paste this if the PR still shows the TO FILL stub.

````md
The event page box, entry screen, festival box and /raffles get the approved Timeline look. The two boxes are now fed by the live per-date read (`raffle_event_box_v1`).

- Off, not read or failed: no box at all. A failed re-read never closes an open entry screen or clears the typed number.
- A past date shows its own winners, or nothing. A date over 60 days away says when winners can pick it. No "Entries closed" in the new look.
- A number WhatsApp cannot reach says why on the next visit (event page, festival entry screen, /raffles).
- `raffle-box` replaces `raffle-switch` in `PUBLIC_QUERY_ROOTS` (#3624), with a test.

Worth knowing when reviewing:
- `raffleCountdown.ts` stays: the drawing only trimmed it, and the old tile still imports it.
- The public board still feeds only "Recent winners" and "Dancers in the draw". If it fails, the box stays without them.
- `FestivalDetail.tsx` was not on the file list, so the festival box takes its date from the page's cached snapshot query.
- With the raffle v2 flag off, the old tile is gated by the same read, so a failed read now hides it too.
- "Cancel" while the WhatsApp is being sent counts the person as entered (the entry is already saved). That is the approved drawing and today's behaviour on close; "Close" may be a truer word.

Tests changed on purpose: `RaffleBlock.board` (no raffle open anywhere now means no box), `removedExtraDatePage` (a failed read used to leave the box on; the owner decided it hides). `useRaffleSwitch.test.ts` went with its hook; its cases moved to `useRaffleEventBox.test.tsx`.

## Verified on real data
- Shapes surveyed: read-only on prod, 729 dates from 60 days back to 120 ahead through `raffle_event_box_v1`: on and coming (115 near, 138 over 60 days, 16 with a held winner), on and past (141 without a winner, 2 with one), off, and cancelled (61, all off). 14 live or ended festivals: single-date, none on today. Pool WhatsApp states: failed, pending, sending, skipped, verified, removed.
- Checks run: unit suite, 43162 passed and 17 failed; the 17 are four live-database contract files (network blocked here) and `integrityCouldNotRun`, the same five files the drawing report recorded as failing on a clean main in this sandbox; typecheck 0 errors; knip, mojibake, dancer-area isolation, legacy tables and integrity pass; phone spec for the raffle field passes with the v2 flag on and off. `check:images` (strict) and `lint:architecture` are red with the same output on main.
- NOT verified: a real entry and a real WhatsApp failure on prod; the Vercel preview (its API is blocked from this session); bundle, first-load, chunk-cycle and lazy-css checks (they cannot run properly in this sandbox, on main either).

## Phone QA
- Sizes checked: 390x844 and 320x640, nothing spills sideways.
- Walked: real app with a faked server using the prod reply shape. Event box on, 90 days away, held winner with a broken photo, past with and without a winner, off, failed; festival open, 10 passes far away, past; entry with no signal (number kept); unreachable number on the event page and /raffles.
- Not verified: a real phone, and iOS Safari.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEVY8NypTdi8MMJX6K
````

After merging main again (#3627, #3628, #3629): typecheck 0 errors, 1008 of 1008 raffle and storage tests, knip, mojibake, isolation and
integrity pass. The full unit suite was not re-run after that merge.
