# Brief: /raffles one winners list in the top "medal" look (Website repo, flag OFF)

Owner approved 2026-12-05 (click pick "Keep"; owner answers: ONE list, top block's look, heading "Winners", all-time, newest first, infinite scroll 20/page, no date line, tap = profile, first name only, no-shows shown too). One branch, one PR.

Size: 4 files, 260 lines

If 4 files is not enough, STOP and write a handover; do not widen.

Flag OFF = `/raffles` byte-for-byte as today (top "This week's winners" block + bottom wall exactly as now). Design: owner-approved mockup of record https://claude.ai/artifact/D3b3EgX2MxZ6jgqdZTpx5T (frame "after"). Reuse existing CSS classes; do not invent styling.

## Step 0: INVENTORY.md first (before any code)
Write the INVENTORY.md content in the PR body (no extra file; file limit). Cover the admin app (n/a, say so), the current Website and the public /raffles page: every element the two current winner blocks show and read (top block `RaffleRedesignA.tsx` ~L280-291 incl. testid `raffles-recent-winners`; `WinnerMedal` ~L120-150; `WinnerItem`; bottom `RaffleWinnersWall.tsx` incl. testids and its loading/empty/error/sentinel/"Show more" states; legacy `src/pages/Raffles.tsx` rows if reachable; tests asserting any of them), the data each reads, file:line cited, GAPs listed. End with a coverage count ("N of N items accounted for"). Flag-off paths must not change.

## Flag
Add `raffleWinnersOneList` in `src/lib/featureFlags.ts`: `import.meta.env.VITE_ENABLE_RAFFLE_WINNERS_ONE_LIST === 'true'`. Default OFF. Beside its neighbours. NOT the old wall flag (that one is already on in prod).

## Behaviour (flag ON, wall flag also on)
- The top "This week's winners" block is NOT rendered. The bottom component renders the heading "Winners" and the list as `<ul className="rd-medals">` with `WinnerItem` + `WinnerMedal` per winner (same round gold-ring photo disc, name, night title, "WON A FREE ENTRY"). No date line, no small row cards.
- Data: existing `useWinnersWall` / `flattenWinners` (`src/lib/raffleWinnersWall.ts`), 20 per page, infinite scroll with the existing IntersectionObserver sentinel + fallback "Show more" button, "Loading older winners&hellip;" line, error with Try again, empty text, loading skeleton: keep all of these states working.
- Map each `WallWinner` to what `WinnerMedal` needs: first name only (`lastInitial` null), photo = `avatarUrl`, link = `profileSlug`. Photos must show WITHOUT depending on `flags.raffleWinnerPhoto` (wall already returns photo only for public pages): pass `photoOn` true on this path. No photo, broken photo or no slug = the existing gold trophy disc, not a link.
- Export `WinnerMedal` and `WinnerItem` (or pass them down as props) and avoid a circular import problem; your choice, smallest diff.
- Reveal animation: delay is `--n*80ms` (`RaffleRedesignA.css` ~L52). On the wall use `n = i % 20` so item 60 does not wait 5 seconds.
- Do NOT touch the board orbs ("Winners ever"/"Winners listed"), the event-page strip, or any copy outside the winners list.
- JSX uses entities (`&rsquo;` `&hellip;` `&mdash;`), never raw Unicode punctuation. Explicit px for tap targets (html font-size ~13.5px on phones).

## Files
1. `src/lib/featureFlags.ts`
2. `src/components/raffles/RaffleRedesignA.tsx`
3. `src/components/raffles/RaffleWinnersWall.tsx`
4. `src/components/raffles/__tests__/RaffleWinnersOneList.test.tsx` (new; if existing tests need a flag stub, keep edits minimal inside this file's count or STOP and say so)

## Tests (must pass)
Flag off: top block + old wall unchanged (existing tests untouched and green). Flag on: no top block; wall shows "Winners" and medals; 3 winners = 3 medals; photo + slug = link to `/dancers/slug`, no slug = not a link; no photo = trophy disc; 25 winners across 2 pages loads page 2 via sentinel; error shows Try again and keeps shown cards; empty shows empty text; delay index wraps at 20.

## Verified / Not verified (PR body)
Run `npm run pre-ship` and the unit tests for the touched files (on the Dell via dell-run.mjs; vitest does not run on this PC); say honestly what you did not run. State that no 390x844 walk was done by you (the lead does it). PR title: `feat(raffles): one winners list in the medal look (flag off)`.
