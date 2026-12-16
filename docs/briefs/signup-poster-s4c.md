Sign-up redesign S4c fix: keep the Teacher/DJ landing after reload or resume
Brief-version: 2
Branch: claude/signup-poster-s4c
Fix-of: #3437
Size: 4 files, 150 lines
Model: opus (sign-in routing)

## Goal
With `flags.dancerSignupPoster` ON, a Teacher or DJ who reloads or comes back before leaving the flow still gets their landing, and an explicit returnTo always wins. Flag OFF stays exactly as today.

## What main lacks
- extends: the branch decides the landing only while the flow stays mounted -- grep: signupIntentLanding

## Blockers (independent review; write a failing test for each first)
1. `OnboardingV3.tsx`: `done` is React state only and `posterResume` never counts bio as missing. A Teacher with no organiser seat who (a) reloads the finished screen, or (b) comes back in a new tab with only bio unanswered, leaves at once with `landing === null` and goes to `/app/home` instead of `/account/t`. Keep a per-user "in the poster flow, not yet left" mark that survives a new tab (localStorage; key helper next to `alreadyListedMarkKey`; blocked storage breaks nothing). On arrival with the mark and nothing left to ask, show the finished screen (or run the same landing decision) instead of leaving at once. Clear the mark on leaving. A finished profile WITHOUT the mark that opens `/app/welcome` behaves as it does now. Test (a), (b) and the no-mark case.
2. `isDefaultEnd` compares the resolved destination, so an explicit `?returnTo=%2Fapp%2Fhome` is overridden. The `APP_HOME_PATH` arm applies only when the raw `returnTo` param is absent. Test it.

## Also fix
3. The "flag OFF: no box" test cannot fail: render flag OFF on the roles step (`buyer_roles: []`), wait for `onboarding-roles`, tick Teacher, assert no box.
4. Add a callback test: a claim-link return with `no_match` sets no already-listed mark.
5. `AuthCallback.tsx`: remove the already-listed mark when the mark is not being set.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
2. `src/lib/auth-otp-routing.ts`
3. `src/pages/AuthCallback.tsx`
4. `tests/client/onboardingPosterListed.test.tsx`

Also fill the PR #3437 description's "Verified on real data" and "Phone QA" sections (replace the TO FILL lines; say honestly what was not rendered) if your tools allow; otherwise put the text in your final report.

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip, the isolation guard, every CI step that applies. No unused exports. No handover files in the branch. Never run `gh api`; read this brief with `git fetch origin brief/signup-poster-s4c && git show FETCH_HEAD:docs/briefs/signup-poster-s4c.md`. If you cannot stay inside these files, stop and say so on this issue.
