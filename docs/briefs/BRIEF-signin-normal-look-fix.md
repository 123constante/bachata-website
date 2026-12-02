# BRIEF: normal /auth shows logo + tabs; neon only for raffle claimants

Repo: Website. Branch: claude/signin-normal-look-fix. One PR. No new switch.
Size: 4 files, 120 lines
Design: the normal tabbed page in Auth.tsx from ~line 569 is the owner-picked look (owner 2026-12-02); reference prototype https://claude.ai/artifact/AB7LxKk4xq9guXLKBizC11 (this PR changes routing only, not the look; polish is a later PR).

## Problem
With VITE_ENABLE_DANCER_ONBOARDING_V3=true, `src/pages/Auth.tsx` (~line 524, `if (DANCER_ONBOARDING_V3_ENABLED && (mode === "signin" || activeStep === "email"))`) and `src/components/MagicLinkConfirmation.tsx` (~line 206, `if (DANCER_ONBOARDING_V3_ENABLED)`) show the neon screens to EVERYONE on /auth. Neon was meant for raffle claimants only. Normal visitors lose the logo and the Sign in / Create account tabs (normal layout = Auth.tsx from ~line 569).

## Change
1. In Auth.tsx compute `raffleClaim = DANCER_ONBOARDING_V3_ENABLED && explicitReturnTo?.startsWith('/raffle/win/')` (explicitReturnTo is already sanitised, see line ~117; raffle links come from `winAuthHref` in `src/modules/raffle-win/model.ts:113`, returnTo=/raffle/win/<token>). Use `raffleClaim` instead of the bare flag at the neon email-screen condition.
2. Pass `raffleClaim` to MagicLinkConfirmation as a new optional prop (default false) and use it in place of the bare flag at its neon branch.
3. Anything else in these two files that reads the flag for the sign-in/code screens: same treatment. Do NOT touch the post-sign-in onboarding steps, home, or other users of the flag.
4. Everything else unchanged: the existing signed-in redirect (Auth.tsx ~140-148), sign-up order (role, details, email), copy, flag file.

## Tests (must fail on unfixed code first)
- Update `src/modules/dancer-app/screens/onboarding/__tests__/neonAuthScreens.test.tsx` (mocks the flag true and expects neon everywhere): neon only with returnTo=/raffle/win/<token>.
- New: flag true + plain /auth shows logo and both tabs (Sign in, Create account) and NOT the neon email screen; same for mode=signup; the code step in MagicLinkConfirmation is normal when raffleClaim is false.
- Run the existing Auth*.test.tsx suites in src/pages/__tests__ and neonAuthLook.test.tsx.

## Rules
Use HTML entities in JSX, not raw unicode punctuation. Source files over 2 KB via scripts/safe-edit.py / safe-write.py. Run the CI steps that apply (npm run test:unit for these files, lint, pre-ship). PR body from ~/.claude/docs/pr-body-template.md with a "Verified on real data" block (honest "Not verified"). Do not merge.
