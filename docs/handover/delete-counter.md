# Handover: delete-account counts (dt_0e691f1ed569)

- PR: #3969, opened by the bot. Code commit: a9301b69f46edd227fbf3964c88e70b67d6bea2f. Never merged or approved by the worker.
- **Left to do:** the PR description still holds the bot's TO FILL stub. The worker could not edit it: `gh pr edit` is refused in cloud sessions and the task forbids `gh api`. Paste the block below over it (both body checks exit 0 on it).
- **Left to do:** the admin migration adding the six `delete_*` step names. Until then the counts are dropped.
- **CI results:** not read by the worker. The table below is sandbox runs only.
- tsc run on a9301b69: 0 errors in branch files.

## PR description

## Summary
Counts how far people get on `/account/settings/delete`: `delete_view`, `delete_blocked`, `delete_hide_instead`, `delete_tap`, `delete_done`, `delete_unknown`, each at most once per visit, outcome `ok`, step and outcome only. No visible change.

- Nothing is sent when signed out. The send is never awaited. `delete_done` goes before sign-out.
- The database part is **not live yet** (read-only check: the prod constraint has no `delete_*` names), so until the admin migration is applied these calls are refused and ignored.
- The behaviour tests sit in `trackAuthStep.contract.test.ts`, the only test file the brief allows. The offline unit run skips `*.contract.test.ts`; this PR's diff is DB-facing, so CI's live gate runs them.
- Over the brief's size guide: about 135 added lines against 110, mostly tests. 4 files.

Preview: none. `claude/*` branches get no Vercel deployment.

### Build rules
1. Saves: n/a (no new save; "%s answer, tapped twice" covers the counter). 2: n/a. 3: "counter %s: delete still signs out, done counted first". 4: n/a (no data shapes). 5: `trackAuthStep` callers unaffected (list only grows); "steps" pins 59. 6: n/a. 7: n/a.

### Six situations
Signed out: "signed out: nothing is sent". No signal / not loaded: "counter %s" (resolves, rejects, throws, never settles). Reload or Back, second save: "once per visit". Account type: no branch on it.

### CI job steps, run in the cloud sandbox
| Step | Result |
|---|---|
| test:unit | 49335 passed, 17 failed in 5 files not touched here; the same 17 fail on main in this sandbox |
| tsc --noEmit -p . | 0 errors |
| eslint on touched code | 0 errors, 1 warning on an untouched line |
| knip, dancer-area isolation, mojibake + self-test, integrity, legacy tables, legacy program RPCs, plan-hygiene self-test | pass |
| lint:architecture, check:images (strict), check:rpc-typing | fail, also on main |
| check:wallclock-brand | fail; no touched file in its report (not re-run on main) |
| npm run build, chunk-cycles, 4 perf self-tests | pass |
| bundle-budget, first-load-requests, lazy-route-css | could not pass here; main fails the same way in this sandbox, so **chunk and size budgets are unproven until CI** |
| e2e account-settings.spec.ts | 8 of 9 pass; `delete_failed` fails with and without this change |
| rest of the e2e suite | not run |

## Verified on real data
- Shapes surveyed: read-only SELECT on the prod step constraint: it has the v3 names and none of the delete names.
- Checks run: unit tests (new ones fail on the old page), type check, the job steps above, browser walk with a mocked backend.
- NOT verified: a real delete or a real count row on prod; bundle budgets; full e2e suite; no independent review yet.

## Phone QA
- Sizes checked: 390x844, 320x844
- Walked: delete view, type DELETE, confirm, deleted page, with the counter answering 404; view, tap and done were sent; no sideways scroll.
- Not verified: a real phone.
