# match-home handover

Done: flag `organiserMatchHome` (VITE_ENABLE_ORGANISER_MATCH_HOME, default off); `R4HomeMatch.tsx` + `r4HomeMatch.css` (all `r4mh-`); one branch in `R4Home.tsx` (flag + organiserHomeV2 renders it, `WaitingList` passed in as a slot, restyled by scoped CSS); `R4Shell.tsx` skips the exit bar on the Home path; 6 tests in `matchHome.flag.test.tsx`.
Reused as-is: `r4HomeV2Of`, `DraftsBox` (already the mockup values), `WaitingList` data and Resend handler, `shareText`. The door/nights data block is copied from `R4HomeV2` (that file is not in the brief's Files list), now also reading `inCount`.
Choices: Stripe cards only on the plain "selling" face, via `r4StripeCardOf` (needs `stripeNudgeV2`): half = sthalf, waiting = stcheck, more = stmore if details not submitted else stpay. Profile tile uses `useProfileProgress` and hides at 0 left.
Not done: no 390x844 browser walk or pixel diff against the nine specs; the R4 header (page switch) is still drawn above the title; bottom tabs unchanged. No PR opened (plain git only, no gh).
Next: run with the flag on, walk each case, fix px diffs; open the PR with the two body sections; end body with "0 new fields, 0 new states, 0 GAP".
tsc (tsconfig.app.json): 0 errors in branch files. Vitest r4 folder: 41 files pass. check:mojibake clean.

## Round 2 (fix brief v2)
Done: R4Header hidden on Home when organiserMatchHome + organiserHomeV2 (R4Shell, same branch as the exit bar); title offset cancelled (.r4mh margin -24px vs .r4-main padding); row sub-line now "Mon 14 Dec · N sold" (short date, sold only when known); waiting list forced to one bordered box with dividers (higher-specificity CSS); Inter Variable and letter-spacing normal on every descendant. New test file matchHomeShell.flag.test.tsx (flag on hides header, off keeps it, other tab keeps it); row test checks short form and one list box.
Checks: vitest r4 folder 42 files / 1959 tests pass; tsc -p tsconfig.app.json: 0 errors in r4 files (run on b4ea5cf before this commit); check:mojibake clean.
Not verified: no 390x844 browser walk and no pixel diff against the nine specs (no organiser login or prod-shaped data in this sandbox), so the top offset and the waiting-box fix are CSS-by-reasoning only. No gh, so the PR #3035 body was not edited.
Suggested PR body:
## Verified on real data
- Shapes surveyed: none this round (read-only SELECT not run); model and data paths unchanged.
- Checks run: vitest r4 folder (1959 pass), tsc, check:mojibake.
- NOT verified: real prod shapes; pixel match against specs.
## Phone QA
- Sizes checked: none in a browser this round.
- Walked: nothing.
- Not verified: 390x844 walk of all nine cases, tab label "Team" vs "You" (existing flag organiserLookYou, untouched).

0 new fields, 0 new states, 0 GAP
