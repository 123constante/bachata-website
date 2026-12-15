# Handover: flag cleanup K4, raffleWinCopyV2 final key removal

Brief: `docs/briefs/BRIEF-flagclean-k4-copyv2-final.md` (branch `brief/flagclean-k4-copyv2-final`).
Branch: `claude/flagclean-k4-copyv2-final`, cut from `origin/main` (3265297).

## Done
- `src/lib/featureFlags.ts`: removed the `raffleWinCopyV2` entry and its comment. No `src/` reader of the key remained after K1, K2a, K2b and K3.
- `scripts/flag-expiry.json`: removed `"raffleWinCopyV2"` from the grandfathered list.
- `tests/e2e/raffle-v3-walk.spec.ts`: removed the `V2` const and the `SUB_PICK` const. The claim check now asserts the ON text (`The first account to sign in keeps the prize. Do not forward this link.`). The `pick` check passes no sub line, because `check()` takes an optional sub.
- `src/modules/dancer-app/screens/onboarding/__tests__/neonAuthScreens.test.tsx`: removed the `flagState` hoist and the `raffleWinCopyV2` mock. The ON assertion remains.
- Edits went through `scripts/safe-edit.py` (every file is over 2 KB).

## Left (other files, deliberately untouched)
These still reference the key only through test mocks or describe-block names. The brief says to leave them alone:
- `src/modules/dancer-app/screens/home/__tests__/goldenTicket.test.tsx`
- `src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx`
- `src/modules/raffle-win/__tests__/copyV2Pick.test.tsx`
- `src/modules/raffle-win/__tests__/screens.test.tsx`
- `src/modules/raffle-win/__tests__/winPolish.test.tsx`
- `src/modules/raffle-win/share/__tests__/shareStepV2.test.tsx`
- `tests/client/AuthNeonRaffleOnly.test.tsx`

## Checks run (commit on this branch)
- `grep -rn raffleWinCopyV2 src scripts tests`: only the test mocks and describe names listed above.
- `node scripts/check-flag-expiry.mjs`: exit 0, 122 flags.
- `npx vitest run src/modules/dancer-app/screens/onboarding`: 16 files, 165 tests, all passed.
- `npx tsc --noEmit -p .`: exit 0, zero errors in the whole project, so zero in touched files.
- `npm run check:mojibake`: exit 0.
- `scripts/prepush-check.mjs` does not exist in this repo. The PR-body and label checks were run by hand, as noted below.

## Next steps
1. Open the PR (see the PR body in the run notes). Auto-merge label `automerge-ok` is only for docs/tests-only PRs under 400 lines. This PR is test-and-flag-only and small, so it qualifies if the owner agrees. Nothing here merges or approves.
2. The Playwright walk spec `tests/e2e/raffle-v3-walk.spec.ts` needs a running app and was not run.

## Not verified
- Playwright walk of `raffle-v3-walk.spec.ts` at 390x844 (needs a running app; not run in this session).
- Vercel preview build for this branch (not checked from here).
- Real-data shape survey: not applicable. No data path changed; this is a flag-key removal.
