# Handover: venue-add W7a

Done: VenueMiniMap (lazy), pin drag -> place + draft, nits 1-4, tests, inventory. PR #2534.
Left: browser walk at 390x844 with a real tile load; run new tests against unfixed code for nits 1/2; full `npm run lint` and `pre-ship`; first-load-requests check needs a prerendered build.
Notes: bundle-budget shows 6 chunk regressions on origin/main too (this env), not from this branch.
tsc run on the pre-handover commit: 0 errors in branch files.
