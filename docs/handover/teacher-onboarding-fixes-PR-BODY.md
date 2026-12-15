Teacher onboarding visible fixes (brief: brief/teacher-onboarding-fixes). Switches stay OFF; switch-off behaviour unchanged.

1. Claim-link sign-up starts with Dancer + Teacher ticked (switch on only). The mockup (D->B) does not show the step skipped ("Sign up, ticks Teacher"), so step 1 is kept, pre-ticked.
2. Saved banner without a city reads "You are on the Teachers page, with your photo."
3. A refused photo shows one red note (the face check's own), Message us kept.

Outside the brief's files: `src/pages/AuthCallback.tsx` (one condition). Review found that the pre-ticked Teacher would make a no_match sign-up see "Already listed?" before going back to the claim link; it is now skipped for teacher-claim returns, behind the same switch.
Shared cause named: `AvatarUpload` has no refusal callback, so the form reads its `data-testid="face-refusal"`; follow-up should add `onRefused`.

## Verified on real data
- Shapes surveyed: prod read-only counts: 320 dancer profiles, 87 with city set and no photo (banner "city not known" shape), 54 with no city; 2 teacher admin claim links.
- Checks run: npm run typecheck (0 errors, branch and main); vitest on touched suites (187 pass; new tests fail on unfixed code); full test:unit (39539 pass, 17 fail in 5 untouched live-DB contract and integrity files); check:mojibake; eslint on touched files (no new findings); pre-ship (timed out in the full suite; its FAILs are all in untouched files).
- NOT verified: profile-check form and banner in a browser with a real account (would need a prod write); Vercel preview; PR CI results.
## Phone QA
- Sizes checked: 390x844 (local dev against prod Supabase, three switches on).
- Walked: /auth?mode=signup&returnTo=/claim/teacher-link/<token> shows Dancer + Teacher ticked, Teacher unticks; /auth?mode=signup shows Dancer only; no horizontal scroll.
- Not verified: teacher-area profile check (photo refused, banner) on a phone; claim page in local dev (404 on the dev server, file unchanged).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCkUkhFBPALMgihn3e
