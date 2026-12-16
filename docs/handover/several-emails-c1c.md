# several-emails C1c handover

Done: EmailCodeProof, TicketPickerB1 (checkCode, checkCodeStep, lost-reply), JoinPage (verify + reload re-check) wait for `sessionAfterSwap()` behind `flags.severalEmails` (dynamic import only inside the flag). `wasSwappedFrom` added to accountSwap.ts. New test `src/lib/__tests__/accountSwapCallSites.test.tsx` (16 tests; 10 fail on unchanged code, all pass now).

## INVENTORY (verifyOtp callers in src, non-test)
- EmailCodeProof.tsx verify: later use = onProven() -> COVERED
- TicketPickerB1.tsx checkCode / checkCodeStep: setVerifiedEmail, startPayment, lost-reply getSession -> COVERED (3 sites)
- JoinPage.tsx verify (via joinApi.verifyJoinCode): claimAtSignIn, recordJoinRoles, query key, rememberUnmatched; reload re-check claimAtSignIn -> COVERED (2 sites)
- Outside brief, not edited: MagicLinkConfirmation.tsx:164 (done in C1b); accountSwap.ts:146 (the swap itself).
GAP (named, not in slice): joinModel.ts email-hint check (`wrong_account` when main email differs from invited one) - handled with the server "invites resolve to main" work.
Coverage: 3 of 3 in-brief callers; 5 of 5 verifyOtp call sites in brief files.

## Verified
- vitest: new test, accountSwap, ticketCodeStep, EmailCodeProof, src/modules/admin-organisers: 39 files / 1305 tests pass.
- tsc -p tsconfig.app.json: 25 errors total, 0 in branch files.
- check:mojibake clean.
## Not verified
- No PR opened (gh pr is unavailable to this worker; owner to open from branch). PR body lines/preview URL not produced.
- check:bundle-budget not run; browser walk 390x844 not done; real-data shape survey not done (no visual change, flag OFF = unchanged paths).
- eslint on touched files shows pre-existing set-state-in-effect errors (informational chain).
