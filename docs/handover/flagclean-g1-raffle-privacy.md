# Handover: flag cleanup G1 - remove `rafflePrivacyLine` switch

Brief: `docs/briefs/BRIEF-flagclean-g1-raffle-privacy.md` (on branch `brief/flagclean-g1-raffle-privacy`).
Branch: `claude/flagclean-g1-raffle-privacy`, based on `origin/main` (4d921c7).

## What changed
The switch was ON in production, so the ON render is now the only render. The OFF branches are gone.

- `src/lib/featureFlags.ts`: removed the `rafflePrivacyLine` key and its 3-line comment.
- `scripts/flag-expiry.json`: removed the `rafflePrivacyLine` entry.
- `src/pages/ExportGuestEntry.tsx`: consent row is now always "You agreed on <date>"; the ISO "Consented at" row is gone. Removed the unused `flags` import.
- `src/pages/Privacy.tsx`: the `privacy-raffle-line` paragraph renders unconditionally. Removed the unused `flags` import.
- `src/pages/PrivacyRaffleData.tsx`: removed the `if (!flags.rafflePrivacyLine) return <NotFound />` guard and the `flags` and `NotFound` imports.
- `src/pages/__tests__/rafflePrivacyLine.test.tsx`: removed the flag mock and the "flag off" case. ON assertions kept; `formatAgreedDate` test kept.

ON behaviour, copy, CSS and layout are unchanged. No other switch was touched. Vercel env vars were not touched (the orchestrator removes `VITE_ENABLE_RAFFLE_PRIVACY_LINE` after merge).

Re-grep after the change: no remaining `rafflePrivacyLine` or `VITE_ENABLE_RAFFLE_PRIVACY_LINE` references in `src/`, `app/`, `api/`, `scripts/`, `.github/`, `docs/`, except the test filename.

Size: 5 source files + 1 test, about 10 insertions and 40 deletions. Under the 8-file / 400-line cap.

## Verified
- `npx vitest run src/pages/__tests__/rafflePrivacyLine.test.tsx`: 3/3 pass.
- `node scripts/check-flag-expiry.mjs`: passed (127 flags).
- `npm run check:mojibake`: no cp1252 corruption.
- `npx tsc --noEmit -p .`: 0 errors, run on the branch head at the time of the push.

## Not verified
- Browser walk at 390x844 not done. The ON path is unchanged, so this is a read-only check, but it has not been seen on a phone.
- Real-data shape survey not done (not in the brief's definition of done).
- `npm run lint`, `pre-ship` and the CI workflow steps were not run locally.
- `scripts/prepush-check.mjs` does not exist on this branch; the PR body label check was not run by script.
- No `/code-review` round was run.

## Next steps
- Review and merge the PR (orchestrator/owner). Do not merge from the worker.
- After merge: remove `VITE_ENABLE_RAFFLE_PRIVACY_LINE` from Vercel env (orchestrator).
