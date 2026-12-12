# Stay clean, sweep 1: delete three old switches (venueDetail, searchV6, peopleWall)

Repo `123constante/bachata-website`. Branch `claude/stay-clean-sweep-1` from `origin/main`, one PR.
Size: 28 files, 800 lines
Over the 5-file cap on purpose: the owner-picked stay-clean plan says one switch group is one worker, one pass (mostly deletions).
Design: none. No screen may change: all three switches have been ON in production for 50 to 211 days.

Read this brief with `git fetch origin brief/stay-clean-sweep-1 && git show FETCH_HEAD:docs/briefs/stay-clean-sweep-1.md`.

## Do
For `flags.venueDetail` (`VITE_ENABLE_VENUE_DETAIL`), `flags.searchV6` (`VITE_ENABLE_SEARCH_V6`) and `flags.peopleWall` (`VITE_ENABLE_PEOPLE_WALL`):
- Keep the ON behaviour, delete the OFF behaviour and the switch itself. Read every condition carefully: `!flags.x`, `a ? b : c`, `flags.searchV6 || v7`.
- Delete code, components, styles and exports that only the OFF path used. Prove each has no other importer before deleting.
- Remove the name from `src/lib/featureFlags.ts`, `.env.example`, comments, test mocks, and every script, workflow or walk list that names it (grep the whole repo, `docs/` excluded).
- Tests: delete the flag-OFF cases and their snapshots; keep the ON cases and keep them green.
- `searchRpc.ts`: the newer `searchV5` and `searchV7` switches stay. With `searchV7` off the call must still be `search_public_v6`.
- `docs/ci-guard-notes.md`: the Knip "Not covered" text sits in a 4th cell of a 3-column table, so it does not render. Move it into the Checks cell.

## Do not
- Do not touch `src/modules/organiser/p3/**`, any other switch, any database object, `package.json` or the lockfile.
- Do not rewrite code that works. Only delete and simplify the three conditions.
- Do not change Vercel environment values.

## Done
- `git grep -E "venueDetail|VENUE_DETAIL|searchV6|SEARCH_V6|peopleWall|PEOPLE_WALL" -- . ':!docs'` finds no switch use (database function names such as `search_public_v6` stay).
- `npx tsc --noEmit -p .`, unit tests, `npm run lint`, the build and `node scripts/check-knip.mjs` are green. Do not add to `scripts/knip-baseline.json`; delete the code Knip reports.
- Walk at 390x844 on the preview with the same environment values: `/venue-entity/<a real venue>`, `/map`, `/search` with the level filter, `/djs`, `/dancers`. Say exactly what was and was not seen.
- PR body lists every deleted file and each condition that was simplified.
