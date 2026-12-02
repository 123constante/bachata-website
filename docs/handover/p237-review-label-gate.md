# P237 review-label-gate handover

Done: workflow `.github/workflows/review-label-gate.yml` (job `gate`), `scripts/review-label-gate.mjs` (pure `decide()` + fetch main, fail closed), 7 tests.
Not required check; no ruleset change in this PR.
Deviation: tests use node:test (vitest include globs do not cover scripts/); run `node --test scripts/__tests__/review-label-gate.test.mjs` (7 pass).
Left: owner rolls out the ruleset after a week of clean runs.
Verified: tests, check-script-conventions, check:mojibake pass. `npm run lint`: 4 links fail identically on clean main (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing).
Not verified: live run against GitHub API; tsc not run (no TS touched).
