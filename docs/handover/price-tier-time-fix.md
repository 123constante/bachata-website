# Handover: price-tier-time review fixes (PR #3491)
Done: summary day uses instantToBird (18:00 tier names its own day; 23:59 / stored 00:00 keep the day); clock faked in date-sensitive tests; Done tapped in the "live early bird" test; new live-step-removal test; four exports un-exported.
## Verified
- `vitest run src/modules/organiser`: 600 files, 18627 passed
- tsc run on branch HEAD before commit: 0 errors
- check-knip: 565 findings, baseline 565, PASS
## Not verified
- Browser walk (no layout change; summary wording only), CI on the PR
