# HANDOVER: signin-hint-s1 (PR1 of 2)

Branch: claude/signin-hint-s1. Code commit: 32007a0. Ticket dt_d53e7d123cec.

## Done
- Everything in BRIEF-signin-hint-s1.md items 1-4 behind flag `signinHint` (default OFF).
- Tests: tests/client/signedInHint.test.ts (hosts, cookie string, blocked/undefined document, set/clear), tests/client/globalHeaderSigninHint.test.tsx (host x hint x user x authStatus x flag table; red-first proven).
- tsc run on 32007a0: 0 errors in branch files (52 total in tsconfig.app.json, all elsewhere).

## Left / next steps
- PR NOT opened: this worker was told never to run gh api and gh pr is refused here. Owner/orchestrator: open a PR from claude/signin-hint-s1 to main with the body below (both PR-body checks exit 0 on it).
- Run pre-ship to the end (sandbox timed out at build:ship).
- Real walk on <name>.bachatacalendar.co.uk with VITE_ENABLE_SIGNIN_HINT=true (Dell walk).
- PR2: sign-in return trip lands back on the event (sanitizeReturnTo, Auth.tsx, Account.tsx untouched here).

## PR body
## Summary
- Event pages on <name>.bachatacalendar.co.uk have no Supabase session (localStorage is per origin), so the header said "Sign in" to signed-in people.
- New non-secret `bc_hint=1` cookie (Domain=.bachatacalendar.co.uk only on our exact hosts; host-only elsewhere; Path=/, SameSite=Lax, Secure on https, 90 days). Set on a real (non-anonymous) resolved session; cleared on a null session only where the session lives (www/apex/localhost/previews), never on an event subdomain.
- GlobalHeader, flag on, event subdomain, no user, hint present: the existing Account icon (same 44px markup) linking to https://www.bachatacalendar.co.uk/account, even before auth resolves. No hint: "Sign in" as today. www unchanged.
- Flag `signinHint` (VITE_ENABLE_SIGNIN_HINT=true), default OFF; OFF = no cookie written, header unchanged.
- Files: src/lib/signedInHint.ts (new), src/components/GlobalHeader.tsx, src/hooks/useAuth.tsx, src/lib/featureFlags.ts, tests/client/signedInHint.test.ts, tests/client/globalHeaderSigninHint.test.tsx (6 files: 4 source within the 5-file source cap, plus 2 tests as briefed).

## Verified on real data
- Shapes surveyed: no DB read needed (no query or RPC touched); the shapes are host x hint x user x authStatus x flag, covered row by row in tests/client/globalHeaderSigninHint.test.tsx (19 rows incl. www, apex, localhost, x.bachatacalendar.co.uk.evil.com, flag off).
- Checks run: vitest on new tests (40 pass; header table red-first on unfixed GlobalHeader: 4 failures), GlobalHeaderSignIn, GlobalHeaderNavV2, src/hooks tests all pass; tsc -p tsconfig.app.json 52 errors, 0 in branch files; check:mojibake clean; npm run lint: 4 links red (check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing) and all 4 are equally red on origin/main, none name a branch file; pre-ship ran to build:ship then hit the sandbox 10-min limit.
- NOT verified: cross-subdomain cookie not walked on the real domains (the Dell walk does it before release); pre-ship build:ship and later steps not completed in sandbox; PR checks not read (no gh access here).

## Phone QA
- Sizes checked: 390x844 attempted locally (react-router dev, subdomain host proxied via Playwright) but the sandbox dev server cannot reach Supabase (ENOTFOUND), so every page rendered the error boundary.
- Walked: header control choice covered by the jsdom table only; the icon reuses the existing Account markup (w-[44px] h-[44px], aria-label "Your account").
- Not verified: real 390x844 walk on an event subdomain with the flag on; Vercel previews are on vercel.app (not an event subdomain) and have the flag off, so the preview shows today's header.

Preview: Vercel preview for branch claude/signin-hint-s1 (URL not readable from this sandbox).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBtRwmUz2h7F1mkvTi
