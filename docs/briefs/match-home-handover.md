# match-home handover

Done: flag `organiserMatchHome` (VITE_ENABLE_ORGANISER_MATCH_HOME, default off); `R4HomeMatch.tsx` + `r4HomeMatch.css` (all `r4mh-`); one branch in `R4Home.tsx` (flag + organiserHomeV2 renders it, `WaitingList` passed in as a slot, restyled by scoped CSS); `R4Shell.tsx` skips the exit bar on the Home path; 6 tests in `matchHome.flag.test.tsx`.
Reused as-is: `r4HomeV2Of`, `DraftsBox` (already the mockup values), `WaitingList` data and Resend handler, `shareText`. The door/nights data block is copied from `R4HomeV2` (that file is not in the brief's Files list), now also reading `inCount`.
Choices: Stripe cards only on the plain "selling" face, via `r4StripeCardOf` (needs `stripeNudgeV2`): half = sthalf, waiting = stcheck, more = stmore if details not submitted else stpay. Profile tile uses `useProfileProgress` and hides at 0 left.
Not done: no 390x844 browser walk or pixel diff against the nine specs; the R4 header (page switch) is still drawn above the title; bottom tabs unchanged. No PR opened (plain git only, no gh).
Next: run with the flag on, walk each case, fix px diffs; open the PR with the two body sections; end body with "0 new fields, 0 new states, 0 GAP".
tsc (tsconfig.app.json): 0 errors in branch files. Vitest r4 folder: 41 files pass. check:mojibake clean.
