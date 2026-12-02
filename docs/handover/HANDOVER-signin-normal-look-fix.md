# Handover: signin-normal-look-fix [dispatch-ticket:dt_91f0f9c1bf24]

Branch `claude/signin-normal-look-fix`. Brief: `brief/signin-normal-look-fix:docs/briefs/BRIEF-signin-normal-look-fix.md`.

## Done
- `src/pages/Auth.tsx`: `raffleClaim = DANCER_ONBOARDING_V3_ENABLED && explicitReturnTo?.startsWith('/raffle/win/')`; the neon email screen now keys on `raffleClaim`; passed to MagicLinkConfirmation.
- `src/components/MagicLinkConfirmation.tsx`: new optional prop `raffleClaim` (default false); neon code screen = flag AND raffleClaim.
- Tests: `neonAuthScreens.test.tsx` updated (neon only with raffleClaim; normal code step when false/omitted). New `src/pages/__tests__/AuthNeonRaffleOnly.test.tsx` (flag on: plain /auth, mode=signin, mode=signup, other returnTo, /raffle/door/ returnTo -> logo + both tabs, no neon; winAuthHref -> neon). 6 of them fail on unfixed code (mode=signup passes on unfixed code too, since sign-up opens on the role step).
- Post-sign-in onboarding, home, signed-in redirect, sign-up order, copy, flag file: untouched.

## Left / next steps
- PR NOT opened: the run prompt forbids `gh api` and gh porcelain is refused here. Owner/orchestrator: open a PR from this branch; the body is in `docs/handover/PR-BODY-signin-normal-look-fix.md` (passes both PR-body checks locally).
- `npm run pre-ship` and `/code-review` were not run.
- Code step (8 digits) not walked in a browser (needs a real email send); covered by unit tests.
