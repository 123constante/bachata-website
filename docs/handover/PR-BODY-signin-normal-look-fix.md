fix(auth): neon sign-in screens only for raffle claimants; normal /auth keeps logo + tabs

With `VITE_ENABLE_DANCER_ONBOARDING_V3=true` every /auth visitor got the neon email and code screens. Now neon shows only when `returnTo` starts with `/raffle/win/` (the `winAuthHref` link). Everyone else gets the normal look: logo plus Sign in / Create account tabs. Routing only, no look changes. Ticket [dispatch-ticket:dt_91f0f9c1bf24].

Preview: the Vercel preview for branch `claude/signin-normal-look-fix` (the URL is not visible from this worker; needs owner: Vercel token). The flag must be on in that env to see the difference.

## Verified on real data
- Shapes surveyed: URL shapes only, no DB data read (this is routing on the URL): plain /auth, mode=signin, mode=signup, returnTo=/event/1, returnTo=/raffle/door/abc, and winAuthHref(token), meaning returnTo=/raffle/win/token.
- Checks run: vitest for all src/pages/__tests__/Auth*, the neon* onboarding tests and src/components (78 files, 1599 tests green); the new tests fail on unfixed code first (6 of 10); tsc 0 errors in touched files; check:mojibake clean; npm run lint has 4 links red (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing), all in files this PR does not touch.
- NOT verified: npm run pre-ship; /code-review; CI checks on the PR; a real raffle win token end to end; the code step in a browser.
## Phone QA
- Sizes checked: 390x844 (Playwright, local dev, flag on).
- Walked: /auth shows the logo and both tabs, no neon; /auth?mode=signup the same; /auth?returnTo=/raffle/win/tok123 shows the neon email screen. No horizontal scroll.
- Not verified: the 8-digit code screen in a browser; a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCEzxdA3ZpyoMVMiNZ
