# Raffle J2c website (handover)

Brief: `docs/briefs/raffle-j2c-web.md` on `brief/raffle-j2c-web` (sha e65d75c). Ticket dt_ebebf9da271c.

## Done

- Deleted the v1 `/raffles` page, the v1 event tile, `useOpenRaffles`, `useEventRaffleConfig`, the
  `submit_raffle_entry` path in `RaffleEntryDialog`, and the three strays in `.tmp/`.
- Deleted with them, because nothing else imported them: `Raffles.css`, `raffleCountdown.ts`, `src/lib/supabase.ts`
  (a re-export), `raffleEnteredKey`, and the entry-id helpers in `raffleWaVerify.ts` (the pool ones stay).

## Reload fix (P861): done in review

A reload after Keep me in shows the kept screen when this browser did the tap (localStorage). An old ended link
with no stored tap behaves as before. Another device still shows the old screen.

## Left

- `scripts/check-lazy-route-css.mjs`: remove the `Raffles` line from `LAZY_ONLY_ALLOWED` (the css is gone). The brief
  forbids `scripts/**`. Seven other entries are stale on main in the same way.
- `RaffleEntryDialog` without `redesign`: no live screen uses that look now, only tests. Not on the brief's list, so kept.
- `flags.raffleV2` is still read by `FestivalRaffleSection.tsx`, so the flag stays.
- `raffle: true` in `tests/e2e-phone/helpers.ts` still fakes `get_event_raffle`, which nothing calls.

## Checks

- tsc run on the final code (subject of the last commit): 0 errors in branch files.
- `npm run test:unit`: 17 failures in 5 files, the same 17 on main in this sandbox (no database key, temp-folder check).
