## Summary
- Deletes the raffle v1 code that never runs: the old `/raffles` page, the old event tile, the `submit_raffle_entry` entry path and their hooks. Raffle v2 is now the only path. No table, stored data or database function is dropped.
- **The reload fix (P861) is NOT in this PR.** The brief says to stop if "You are back in the draw" is untrue for old ended wins. It is: 15 production links give the same answer as a person who tapped Keep me in, and 9 of those people hold another win, so they are not in the draw.
- Wording that is true for everyone: "This free night has ended" / "We will message you if you win again." The other way is a new key from the admin repo that says this win was paused and then cleared.

## Beyond the brief's file list
- Also deleted, because these deletions left them with no importer: `Raffles.css`, `raffleCountdown.ts`, `src/lib/supabase.ts` (a re-export), `raffleEnteredKey`, and the entry-id helpers in `raffleWaVerify.ts`.
- `AppChrome.tsx`: the site footer on `/raffles` was hidden only with the v2 flag on. It is now always hidden there, because that page has its own footer.
- Over the size cap (15 files, 700 lines): mostly removed lines, plus one-line mock clean-ups in the raffle tests.

## Kept, please note
- `scripts/check-lazy-route-css.mjs` still lists `Raffles`, whose css is gone. The brief forbids `scripts/**`; the line needs removing. The guard is already red on main in my sandbox build, with 7 other stale entries.
- `RaffleEntryDialog` without `redesign`: only tests use it now. Not on the brief's list.
- `flags.raffleV2` stays: the festival raffle box and the raffle door still read it.

## Tests changed
- Tests of deleted code are gone (v1 flag-off cases, v1 hooks, the old organiser band).
- `useRaffleBoard.test.ts` pinned `flags.raffleV2 ? <RaffleRedesignA` in `Raffles.tsx`. That switch is what this PR removes, so it now pins the page and the festival box's flag.

## Per-job checks (run locally)
| Job | Result |
|---|---|
| typecheck | 0 errors |
| unit-tests | 48,174 passed, 17 failed in 5 files; the same 17 fail on main here (no database key, temp-folder check). Full run was before the footer fix; 427 affected tests passed after it |
| knip, integrity, mojibake, dancer-area isolation, legacy tables, legacy program RPCs | pass |
| chunk-cycles | pass |
| rpc-typing, wallclock-brand, images (strict), lint:architecture | red, identical on main |
| lazy-route-css | red on main; this PR adds one stale entry (above) |
| bundle-budget, first-load-requests, doc-weight, ci-wallclock | could not measure in the sandbox |
| phone-qa | the raffle phone field spec passes at 390x844; the rest left to CI |
| e2e-smoke, seo, lighthouse | not run locally, left to CI |

## Verified on real data
- Shapes surveyed: production, read-only, counts only: every raffle win link by state, end note, and "ended / paused" answer; the 15 "ended, not paused" links by other wins held (7 waiting to be picked, 2 locked, 6 none and in the draw). `raffle_ended_wins` has 0 rows. `raffle_join_pool_v1` refusal reasons read from the live function.
- Checks run: unit tests, typecheck and guards in the table above; browser walk against a fake Supabase with replies in the live functions' shapes.
- NOT verified: that `VITE_ENABLE_RAFFLE_V2` is on in production (taken from the brief; the site is not reachable from this session). No live entry was sent.

## Phone QA
- Sizes checked: 390x844 and 320x640, nothing spills sideways.
- Walked: `/raffles` and an event page: open the entry form, type a number, enter, "Got it", reload keeps "You're in"; a past date with a winner; raffle off; raffle read failed (no box, no old parts). No old raffle call was made.
- Not verified: a real phone, the preview build (Vercel is not reachable from this session), and the festival page.
