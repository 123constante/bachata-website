# Fix round 3: website#3080

Size: 1 files, 5 lines

Work ON the existing branch `claude/ev-shell-w1` (PR #3080). Do not open a new PR.
File: `src/modules/organiser/p3/v2/EventShell.tsx`.

The type check fails: `TS2459 Module '"../../events/eventModel"' declares 'WorkspaceDate' locally, but it is not exported.`

Fix line 3: import `EventWorkspace` from `../../events/eventModel` as now, and import `WorkspaceDate` from `../../shared/seriesModel` (where it is declared; `events/schedule.ts` does the same). Change nothing else.

Run tsc (0 new errors) and the organiser tests; push to the same branch with `[worker-done <ticket>]` in the last commit subject.
