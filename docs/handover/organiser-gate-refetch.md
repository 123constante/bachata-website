# Handover: organiser gate refetch (P511)

Done: FinishFirst refetches profile completion once per refusal (`refetchedOnce`) before going to /finish-profile; if still complete it stays on the refusal screen; sentToFinish moved to `startOrganiserGate.ts`, keyed by user id and cleared on sign-out; double-tap test made non-vacuous (verified it fails with the inFlight guard removed); new tests.
Left: PR not opened (plain git only, no gh). Needs /code-review, phone walk at 390x844, preview URL.
tsc run on this branch (tsconfig.app.json): 25 errors, 0 in branch files.

## Verified
- vitest src/modules/organiser/self-signup: 45 pass; check:mojibake clean.
## Not verified
- /code-review, browser walk, CI, real-data shape survey (no screen change).
