# Raffle J2c website (handover)

Brief: `docs/briefs/raffle-j2c-web.md` on `brief/raffle-j2c-web` (sha e65d75c). Ticket dt_ebebf9da271c.

## Done

- Deleted the v1 `/raffles` page, the v1 event tile, `useOpenRaffles`, `useEventRaffleConfig`, the
  `submit_raffle_entry` path in `RaffleEntryDialog`, and the three strays in `.tmp/`.
- Deleted with them, because nothing else imported them: `Raffles.css`, `raffleCountdown.ts`, `src/lib/supabase.ts`
  (a re-export), `raffleEnteredKey`, and the entry-id helpers in `raffleWaVerify.ts` (the pool ones stay).

## Not done: the reload fix (P861), stopped as the brief says

`raffle_win_keep_in_state_v1` answers "ended, not paused" for a person who tapped Keep me in AND for an old ended
win that was never paused. Counts on production, 2026-12-30: 15 links give that answer. 6 of those people are in the
draw. The other 9 hold another win (7 waiting to be picked, 2 locked), so they are not in the draw and
"You are back in the draw" would be false for them. `raffle_ended_wins` has no rows yet, so nobody has tapped so far.

Wording that is true for all of them: title "This free night has ended", line "We will message you if you win again.",
button "Go to the home page".

Or keep today's words and have the admin repo add a key to the state function that is true only when this win was
paused and then cleared (`raffle_ended_wins.cleared_at`). The page would show the done state only for that key.

## Left

- `scripts/check-lazy-route-css.mjs`: remove the `Raffles` line from `LAZY_ONLY_ALLOWED` (the css is gone). The brief
  forbids `scripts/**`. Seven other entries are stale on main in the same way.
- `RaffleEntryDialog` without `redesign`: no live screen uses that look now, only tests. Not on the brief's list, so kept.
- `flags.raffleV2` is still read by `FestivalRaffleSection.tsx`, so the flag stays.
- `raffle: true` in `tests/e2e-phone/helpers.ts` still fakes `get_event_raffle`, which nothing calls.

## Checks

- tsc run on the final code (subject of the last commit): 0 errors in branch files.
- `npm run test:unit`: 17 failures in 5 files, the same 17 on main in this sandbox (no database key, temp-folder check).
