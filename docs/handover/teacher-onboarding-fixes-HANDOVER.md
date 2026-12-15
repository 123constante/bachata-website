# HANDOVER: teacher onboarding visible fixes (dt_99dd04b20732)

Branch: claude/teacher-onboarding-fixes. All three switches stay OFF; with them off, behaviour is unchanged (tests cover each).

## Done
1. Claim-link sign-up: /auth?mode=signup&returnTo=/claim/teacher-link/<token> starts with Dancer + Teacher ticked (switch VITE_ENABLE_TEACHER_CLAIM_SIGNUP on only); Teacher can be unticked. Mockup D->B: strip says "Sign up, ticks Teacher"; no frame shows step 1 skipped, so step 1 stays, pre-ticked.
   - Review finding fixed in the same PR (6th file, outside the brief): AuthCallback no longer shows "Already listed?" before returning a claim-link sign-up to its claim link (the pre-ticked Teacher plus a dancer claim of no_match would otherwise trigger it). Gated on the same switch.
2. Saved banner without a city: "You are on the Teachers page, with your photo." With a city it is unchanged. No cheap existing read gives the saved city name (useProfileCompletion returns status/missing/profileId only), so a city already on the profile still shows the no-city sentence. Prod: 87 of 320 dancer profiles have a city and no photo (this shape).
3. Photo refused: one red note (the photo block's own refusal); "Cannot add a photo? Message us" kept. A network error still shows the upload-failed line.

## Left / next steps
- Shared cause (G2): AvatarUpload has no refusal callback, so TeacherProfileCheck reads the block's DOM (data-testid="face-refusal"). Add onRefused to AvatarUpload in a follow-up and drive this from it.
- With organiserSelfServe OFF, a sign-up drops every returnTo (shouldHonorReturnTo), so a claim-link sign-up would land on the teacher area, not the claim. This was already broken before this PR (the token was never redeemed); check the flag is on before turning the claim switch on.
- PR not opened by this worker (gh/gh api not allowed here): open from the compare URL.

## Verification
- tsc run on 60c5165: 0 errors in branch files (npm run typecheck, tsconfig.app.json; main also 0).
- Unit: 39539 passed; 17 failed in 5 live-DB contract and integrity files, none of them touched here.
- pre-ship: timed out at 10 min in the full suite; FAILs it printed are all in untouched files (raffle/guest-list RPC guard, rpc-typing allowlist, BachataWeekend, journey grid).
- Walk 390x844 (local dev, prod Supabase, switches on): claim sign-up Dancer+Teacher, untick works, plain sign-up Dancer only, no horizontal scroll.
- Not verified: profile-check form and banner in a browser (needs a signed-in incomplete account, which would be a prod write); claim page in local dev returned 404 (SSR route, unchanged file); Vercel preview URL not read; PR checks not seen.
