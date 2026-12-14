# PR #3189: CI red, `useCancelReasons()` mounts on every night page (flag organiserMatchEventPage)

Size: 1 files, 15 lines
Design: none new (no visible change; the frozen `ev-c-cancelled-*` frames stay as they are).

Branch `claude/ev-cancel-fix` (PR open; keep it).

`src/modules/organiser/p3/v2/CancelNight.tsx`, `NightCancelArea`: it calls `useCancelReasons()` on every mount. About 30 tests in 9 files mock `CancelEventSheet` or `selfServeApi` without it and now fail ("No \"fetchCancellationReasons\" export is defined on the mock").

Fix in the source, not in the tests:

1. Add a small component, not exported, in the same file (for example `CancelledReason({ reason }: { reason?: string | null })`) that calls `useCancelReasons()` and returns `<p className="cn1-why">{CN.dancersSee(reason)}</p>` or `null`, using the same `realReason` condition as today.
2. Render it only inside the `wide && !noButtons && nightCancelled` branch, in place of the `realReason ? ... : null` line.
3. Remove `const reasons = useCancelReasons();` and `const realReason` from `NightCancelArea`.

Change no test, no CSS, no wording. Do not run tests locally if they cannot run; CI does that. Never run `gh api`.
