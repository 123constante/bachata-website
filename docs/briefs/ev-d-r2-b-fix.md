# Brief: ev-d r2 B fix, review 3177-r1
Brief-version: 1
Branch: claude/ev-d-r2b
Lane: normal, Sonnet.

Size: 1 files, 5 lines
Design: none (test guard only, no screen change). Original brief: `docs/briefs/ev-d-r2-b.md` on branch brief/ev-d-r2b.

## Goal
PR #3177 is on this branch and CI is red: src/modules/organiser/shared/__tests__/publicCache.test.tsx "F-33 completeness" counts `p3/r4/__fixtures__/eventDatesFixture.ts` as a command sender because its fake rpc names `'series_command_p5'` / `'occurrence_command_p5'`.
Add one exemption line for that file, next to the existing eventFixture.tsx exemption, with the reason "test page fake rpc, nothing is written". Change nothing else. Do NOT weaken the SENDS pattern.

## Done when
CI green. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply. Never run `gh api`.

## Verified on real data
- Shapes surveyed: none needed (test-only).
