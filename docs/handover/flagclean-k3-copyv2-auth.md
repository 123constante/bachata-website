# Handover: flag cleanup K3 — raffleWinCopyV2 in the sign-in screens

Branch: `claude/flagclean-k3-copyv2-auth` (from `origin/main` f175699).
Ticket: dt_082035b66614. Brief: `docs/briefs/BRIEF-flagclean-k3-copyv2-auth.md` (branch `brief/flagclean-k3-copyv2-auth`, sha 917d2976568338e2505abf3114cdd1c4294a4425).

## Done
- `src/components/MagicLinkConfirmation.tsx`: the sub line on the raffle code screen is now the ON text, `Type the 8 digit code we sent.` The now-unused `flags` import is removed.
- `src/pages/Auth.tsx`: the raffle email screen heading and sub are now the ON texts, `Enter your email` and `No password. We email you 8 digits code.`. `flags` import kept (still reads `signinHint` and `organiserSelfServe`).
- `tests/client/AuthNeonRaffleOnly.test.tsx`: flag mock is now `flags: {}`. The `flagState` toggle and the OFF assertions are gone. The raffle copy test and the non-raffle test remain, ON-only.

## Not changed (by brief)
- `src/lib/featureFlags.ts` — `raffleWinCopyV2` stays, because raffle-win modules still read it.
- `scripts/flag-expiry.json` — untouched per brief.
- `src/modules/dancer-app/**`, `src/modules/raffle-win/**` — untouched.

## Checks
- `npx vitest run tests/client/AuthNeonRaffleOnly.test.tsx tests/client/authSigninPolish.test.tsx`: 2 files, 30 tests passed.
- `node scripts/check-flag-expiry.mjs`: passed (123 flags).
- `npm run check:mojibake`: passed (3632 files, no cp1252 corruption).
- Typecheck: `npx tsc -p tsconfig.app.json --noEmit` (the project `typecheck` script minus the react-router typegen step) exits non-zero from pre-existing errors elsewhere. 0 errors in the touched files (`MagicLinkConfirmation`, `pages/Auth.tsx`, `AuthNeonRaffleOnly.test.tsx`). `npx tsc --noEmit -p .` was blocked by a hook: the root tsconfig has `files: []`, so it checks nothing.
- `scripts/prepush-check.mjs` does not exist in this repo. Checked by hand: PR body labels are exact; no Undo SQL and no new entry-point scripts in this PR.

## Not verified
- Browser walk at 390x844: the raffle email screen was walked (ON copy shown, dev server with the v3 and copy-v2 flags on). The code screen was not walked (needs a live OTP send). Prod-shaped data walk: not done; this is copy-only on the live ON path.
- PR not opened: no GitHub PR tool is reachable from this worker (`gh pr` and `gh api` are refused here). The PR body is ready in the worker scratch copy; the owner or an orchestrator needs to open the PR from `claude/flagclean-k3-copyv2-auth`.
- Shape survey on prod Supabase: not applicable (no data read or written).
- Vercel preview: see PR body.

## Undo
Revert the PR. The ON copy is the live text; the OFF text is removed.

## Next steps
- After merge, `raffleWinCopyV2` can be removed from the flag registry and `flag-expiry.json` in a separate PR (not in this brief).
