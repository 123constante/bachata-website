# BRIEF: repair the mocked raffle winner walk spec

Brief-version: 2

Repo: Website. Branch: claude/raffle-walk-spec-repair. One PR. Tests only, no src change, no switch.
Size: 1 file, 120 lines max.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-walk-spec-repair && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-walk-spec-repair.md`.

## Files
- tests/e2e/raffle-v3-walk.spec.ts

## What main lacks
- The existing spec tests/e2e/raffle-v3-walk.spec.ts (#1888) is stale and never reaches the honest, share, QR and door screens on current main. -- grep: share-friends-note and my_dancer_edit_v1 are absent from it. It is not a duplicate: this repairs that spec.
Found by the 2026-12-02 Dell walk, items 1-6 below.
1. Pick step: the event is now an accordion `EventCard` (src/modules/raffle-win/pick/EventCard.tsx). The spec expects `aria-pressed` on the event button. Fix: click the event button (it has `aria-expanded`), then click the first date button inside `getByRole('group', { name: /Upcoming dates/ })`, then `Lock this night`. Do not click the event twice.
2. Profile mock: after Lock, src/pages/RaffleWin.tsx calls rpc `my_dancer_edit_v1` and shows a profile step unless avatar_url, first_name, dance_role, based_city_id, nationality and a non-empty languages array are all present. The spec returns `[]` for unknown calls, so it lands on "We need a few details". Fix: add a handler `my_dancer_edit_v1` returning `{ profile_id: 'p1', avatar_url: 'https://x.test/a.png', first_name: 'Aisha', dance_role: 'Lead', based_city_id: 'c1', nationality: 'GB', languages: ['en'] }` next to `raffle_win_lock_v2`.
3. Wording: `check()` asserts exact heading and sub text, so it fails with `VITE_ENABLE_RAFFLE_WIN_COPY_V2=true`. Make the expected strings depend on `process.env.VITE_ENABLE_RAFFLE_WIN_COPY_V2 === 'true'` (new copy from src/modules/raffle-win, grep the strings; old copy as today).
4. Share step with the flag on: assert `getByTestId('share-friends-note')` has text `Your friends can enter the next draw too.`; with it off assert it has count 0.
5. Door: `/raffle/door/:token` renders only when `flags.raffleV2` (src/components/AnimatedRoutes.tsx:303). Confirm the spec run sets `VITE_ENABLE_RAFFLE_V2=true`; if the door still redirects to "/", find out why and report it under Not verified (do not edit src).
6. Shots dir: write screenshots under an env dir `WALK_DIR` (default `docs/design/raffle-v3/walk`), so a walk does not overwrite committed PNGs. Do not commit PNGs.

## Known note (do not fix here)
At 390x844 the "One last thing" sheet Confirm button measured y=850, below the 844 screen, with the flag on AND off (owner problem P308). If the spec has a tap-target or viewport check, log it, do not hide it.

## Done when
Spec runs green or fails only with a named, reported reason: `VITE_ENABLE_RAFFLE_V2=true VITE_ENABLE_RAFFLE_SHARE_POSTER=true VITE_ENABLE_RAFFLE_WIN_COPY_V2=true npx playwright test tests/e2e/raffle-v3-walk.spec.ts --project=chromium --workers=1` and again with WIN_COPY_V2 unset. If the machine is low on memory or the dev server times out, do not retry in a loop: report it under Not verified (a Dell walk will run it). typecheck and `npm run check:mojibake` green. PR body with the exact "Verified on real data" block and an honest "Not verified".
