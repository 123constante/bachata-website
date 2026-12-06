# Handover: festival headliners, Website slice 1 (data and switch)

Brief: `docs/briefs/headliners-web-data.md` on `brief/headliners-web-data`. Branch `claude/headliners-web-data`.
Ticket dt_f145ed67d3e0.

## Done
- `featureFlags.festivalHeadliners` (`VITE_ENABLE_FESTIVAL_HEADLINERS`, off). Nothing reads it yet: no screen change on or off.
- `FestivalHeadliner = FestivalArtist & { role }`; `FestivalDetail.headliners` parsed from the TOP-LEVEL
  `payload.headliners` by `parseHeadliners` (order kept, no dedupe vs lineup, missing/non-array = `[]`, element with no id
  or unknown role dropped). href: teacher `/teachers/<id>`, dj `/djs/<id>`, performer `/dancers/<id>` (the public RPC
  resolves a performer row as profile type `dancer`, and `/dancers/` is the site's dancer route, `ROLE_PAGE_BASE`).
- `src/modules/organiser/events/festivalHeadliners.ts`: port of admin `lib/festivalHeadliners.ts` (main, read 2026-12-06).
  Removal matches admin: the person's headliner row is dropped (also when it was an existing row that got flagged);
  their other rows stay. Note for slice 2/3: that means un-headlining a flagged lineup row removes it from the artist
  list on save -- same as admin today. If the owner wants "unflag" instead, change both repos together.
- `series_festival_artists_set_v1` added to `scripts/onboarding-write-doors.json` (`gated` + wrapper). Prod read
  2026-12-06: the set RPC calls `_require_onboarding_for_door_v1`, the live guard body names it, live gated=14 (>= 11).
- 18 unit tests in `src/modules/organiser/events/__tests__/festivalHeadliners.test.ts`.

## Checks
- vitest: new file 18/18; `src/modules/event-page/__tests__` green.
- tsc (`-p tsconfig.app.json`): 0 errors in branch files (repo has pre-existing errors in unrelated test files on main).
- `npm run lint`: my only red link (`check:onboarding-write-doors` for the new RPC) fixed. Still red on main and not
  touched here: `check:onboarding-write-doors` (10 other files), `check:no-social-word`, `lint:architecture`,
  `check:rpc-typing`.
- `check:mojibake` clean.

## Not done / next
- PR not opened by this worker: the run rules forbid `gh api` and no other GitHub write path was available.
  Owner/orchestrator: open a PR from `claude/headliners-web-data` with the body below.
- `/code-review` not run (pure data slice, no screen, no save UI).
- Slices 2 and 3 (public block, organiser picker) read the flag.

## PR body
## Summary
Festival headliners, Website slice 1 of 3: data and switch, no screen change.
- Flag `festivalHeadliners` (`VITE_ENABLE_FESTIVAL_HEADLINERS`), off by default.
- `FestivalDetail.headliners` parsed from the top-level `headliners` key of `get_public_festival_detail_v2` (order kept, no dedupe, hrefs per role, performer -> `/dancers/<id>`).
- `src/modules/organiser/events/festivalHeadliners.ts`: load/save + pure add/remove/reorder, ported from admin `lib/festivalHeadliners.ts`; full-replace payload of exactly `{person_id, role, is_headliner}` for every row.
- `series_festival_artists_set_v1` added to the onboarding door guard config (prod guard gates it).

## Verified on real data
- Shapes surveyed: prod has 0 flagged rows apart from one test draft (event_series_festival_artist_p5: 1 row total, 1 flagged, 1 series); shapes come from the migration SQL (admin 20261206172442, 20261206194735), not from live rows.
- Checks run: vitest festivalHeadliners.test.ts 18/18 and event-page parser tests; tsc -p tsconfig.app.json 0 errors in branch files; check:onboarding-write-doors no longer names the new RPC; check:mojibake clean.
- NOT verified: no browser walk (no screen change in this PR); lint links already red on main (no-social-word, lint:architecture, rpc-typing, other onboarding-door files) not fixed here; /code-review not run.
