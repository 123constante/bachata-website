# Handover: claim-anyone-fixbatch (dt_751ba0334342)

Brief: brief/claim-anyone-fixbatch:docs/briefs/claim-anyone-fixbatch.md (sha 2ce41a5). Fix-of #3352.
Branch: claude/claim-anyone-fixbatch. PR: NOT opened (worker told never to run gh api; open from the body below).

## Done
1. People waiting "Copied" toast portalled to document.body (same classes, same text). Walk at 390x844,
   scrolled to the last of 40 rows: toast top at viewport y=791, height 37 (spec 792; 1px is local font metrics).
2. AuthCallback: no finish-profile hop armed when CLAIM_ANYONE_ENABLED and the URL returnTo (else the
   sanitized stored pending returnTo, read before anything removes it) is a claim link. Switch off unchanged.
3. Tests. Against UNFIXED code: AuthCallbackClaimFinishHop 4 failed (claim returnTo in URL x signin/signup/no mode,
   claim returnTo only in storage), 2 passed (non-claim armed, switch off armed); AdminPeopleWaitingPage
   "toast is a child of document.body" failed. With the fix: `npx vitest run src/pages src/modules/teacher-claim`
   68 files / 1284 tests pass.

## Inventory (coverage 6/6 + 1/1)
- AuthCallback.tsx arm site: the single `shouldArmFinishHop(...)` call in resolveSession (was L228). URL returnTo L117;
  stored pending returnTo read at L167/L233/L342, removed at L168/L235/L334/L344, all after the arm. signin, signup,
  and the emailed link (no mode) all pass the one arm site.
- AdminPeopleWaitingPage.tsx transient fixed-position elements: 1 (the toast).

## PR body (validated with check-pr-real-data-verified + check-pr-phone-qa, both exit 0)
See docs/handover/claim-anyone-fixbatch-pr-body.md.

## Left / next steps
- Open the PR from the body file; get the Vercel preview URL (api.vercel.com is blocked from this sandbox).
- Owner phone walk with VITE_ENABLE_CLAIM_ANYONE on: claim link -> first sign-in lands on the claim page.

tsc run on de8bf50: 0 errors in branch files (repo-wide tsc exits 2 on files this branch does not touch).
