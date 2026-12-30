# Handover: give a free night to a friend (website), 2026-12-30

Branch `feat/raffle-give-friend`. Ticket dt_3ac3fec5192a. **No PR yet.** Brief: branch `brief/raffle-give-friend`, `docs/briefs/raffle-give-friend.md`.

## Done
- All screens, the `/raffle/gift/:token` page, the guard lists and 58 tests. One code review; its findings are fixed or listed in the PR body.
- `origin/main` merged at 3bdeee96eb.

## Open
1. **Open the PR.** `gh pr create` is refused in cloud sessions (HTTP 403, GraphQL), `gh api` was forbidden by the task, and the PR bot only watches `claude/**` and `ccr-*`. Title: `feat(raffle): a winner can give their free night to a friend`. Body, ready to use: `docs/handover/raffle-give-friend-pr-body.md`.
2. Put the preview address in the PR body.
3. If the Vercel build fails in `check:lazy-route-css` naming `GiveScreens`, add it to `LAZY_ONLY_ALLOWED` (it was `raffleNightCards` on main). Add it only if the build names it: an entry that is not needed is also red.
4. CI has not run on this branch. The e2e suites and a full `pre-ship` have not been run.

## Next, when the server job is live
- Walk it against the real functions. Check which key carries the given night's date: the page reads `night.start_local`, then `given_night`.
