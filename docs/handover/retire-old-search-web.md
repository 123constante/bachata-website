# Handover: retire old search checks (P814)

Branch `claude/retire-old-search-web`. Code is finished. **No PR is open:** `gh pr create` is refused in this
session and the ticket forbids `gh api`. Left to do:

1. Open the PR: title `ci(search): move the search checks off v4/v5 onto the live search`, body = everything below the line.
2. Run the `db-contract-check` workflow by hand on the branch (the sandbox could not reach Supabase as `anon`).
3. Admin repo, before or with the revoke: re-point `check_people_public_read_contract_v1` off `search_public_v4`.

tsc run on 21fc170: 0 errors in branch files.

---

Moves every CI check that called `search_public_v4` / `v5` onto the search the live site calls, so the admin repo can revoke the old ones. Checks and test stubs only: no app code, screens or types.

**Which search is live:** Supabase API logs for the 24h to 2026-12-28 show browsers calling `search_public_v7` (typed search) and `search_public_v8` (Explore). Only Node, i.e. these checks, still called v5; nothing called v3 or v4 directly. The checks now read one constant, `LIVE_SEARCH_FN` in `scripts/lib/live-search.mjs`, set to v7. v8 has no contract check, before or after this PR.

## BLOCKER for the admin revoke (not fixable in this repo)
- `check_people_public_read_contract_v1` runs as the caller and calls `search_public_v4` inside the database. Revoking v4 from `anon` before that function is re-pointed makes the nightly people check fail with "permission denied". Re-point it to v7 (`people` section) in the same admin migration as the revoke, or earlier.
- `check_venue_publish_gate_contract_v1` runs as its owner, so it survives the revoke, but it still inspects v5. It should name v7 too.

## What changed
- `check-search-public-v5.mjs` (filename kept): same assertions on v7. New: `people` rows must have known roles and no repeats, and "bachata" must find someone.
- `check-surface-time-agreement.mjs`: search half reads v7. An empty sample, or no series found by name, now FAILS; both used to pass.
- `check-venue-publish-gate.mjs`: new anon check that every venue v7 returns for five broad words is public.
- `check-people-public-read-contract.mjs`: the favourite-style recall test now also runs against v7. It probes listed teachers only, because search hides unfinished dancers. A full section counts as unproven, and at least one style must be proven.
- `fakeSupabase.mjs`: the v4 stub is now v6, which is what the app calls in the phone test build (its config leaves `searchV7` off). The v4 stub was never called.
- Workflow step name and comments; script-conventions allowlist shrunk by one.

## Assertions that could not move as they were
- `teachers`, `djs`, `dancers` must each be an array: v7 has one `people` list instead. Replaced by the `people` checks above.
- Static read of the search function's own SQL for the venue gate: lives in the admin RPC, still pointed at v5. The new anon check covers behaviour only, and sees a leaked draft only if one of the five words matches it (4 of 11 drafts today).

## Script runs
**Not run against production from here:** this sandbox blocks the Supabase host (each script exits with `fetch failed`). Two substitutes:

1. The same assertions as read-only SQL on production, v7 (run as `postgres`, not `anon`):
```
bachata: total 120, 50 events, 0 without is_ended, 0 leaked past events; include_past surfaces 11 past events
empty: total 0 | zzxqwlllk: total 0, no suggestion | bachatta: total 28
start times: 39 sampled, 39 found by name, 0 mismatched
venues: 47 distinct from the five words, 0 outside the public directory
recall: 49 teacher/style pairs, 14 provable, 0 missing
```
2. Each script run against a local stub server: all four exit 0 on good data, and exit 1 on each planted fault (leaked past event, missing roles, +1h start time, series not found, empty sample, draft venue, no venues, lost recall, no provable style).

Please run the `db-contract-check` workflow by hand on this branch before merging.

## Verified on real data
- Shapes surveyed: v7 on production, read-only, counts only (figures above).
- Checks run: full unit suite (Test Files 5 failed | 1818 passed (1823); Tests 17 failed | 45767 passed | 27 skipped (45811); the same 17 tests in 5 files fail on `main` in this sandbox); phone search specs 4 of 4 at 390x844 and 360x640; tsc 0 errors; knip, dancer-area isolation, mojibake and script-conventions pass.
- NOT verified: the four scripts against production as `anon`; the workflow itself; CI results on this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiC1pTWjNRXLtoVz8oW
