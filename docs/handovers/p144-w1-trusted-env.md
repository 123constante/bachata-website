# P144 W1 handover

Done: environment trusted added to 7 jobs in 5 workflows. Left: open PR (no gh in this run) with the body below. tsc not run (no TS touched).

P144 W1, plan: P144-env-secrets-plan.md

| file | job | trigger | action |
|---|---|---|---|
| auto-merge-on-open.yml | arm | pull_request_target (main) | added environment trusted, deployment false |
| automation-identity-check.yml | identity | push main / schedule / dispatch | added environment trusted, deployment false |
| autopilot.yml | arming | schedule / dispatch | added environment trusted, deployment false (per brief; reads no repo secret itself) |
| autopilot.yml | autopilot | schedule / dispatch | added environment trusted, deployment false |
| autopilot.yml | announce-failure | schedule / dispatch | added environment trusted, deployment false (per brief; reads no repo secret itself) |
| bot-automerge.yml | decide | pull_request_target (main) | added environment trusted, deployment false |
| pr-auto-rebase.yml | rebase | schedule / dispatch | added environment trusted, deployment false |

No job in these files also runs on pull_request or a non-main push. No secrets/envs/settings touched. No actionlint pin exists in this repo, so no bump.

## Verified on real data
- Shapes surveyed: none needed (workflow YAML only, no data read)
- Checks run: YAML parse of all 5 files confirms the environment block on each listed job; CRLF kept consistent in autopilot.yml
- NOT verified: actionlint (not installed, no pin in repo); the `trusted` environment must exist on GitHub or these jobs fail; tsc not run (no TS touched)
