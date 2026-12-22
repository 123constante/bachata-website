# Handover: home-jobs-fixes (ticket dt_eb56982968ca)

Branch `claude/home-jobs-fixes` from origin/main 25a0733. PR body ready in `PR-BODY.md` (both PR-body checks exit 0 on it). Inventory in `INVENTORY.md`.

## Done
All six brief items and every line of the failure list, each with a test run against the unfixed code first (failed there, passes now). See PR-BODY.md Summary.

## Not done / needs owner
- **PR not opened**: this worker may not run `gh api` and `gh pr` is refused here. Open it from `claude/home-jobs-fixes` with the body in `PR-BODY.md`.
- **Preview URL**: api.vercel.com is blocked by this session's network policy (403), so no preview URL in the body. Add it when opening the PR.
- No browser walk at 390x844 (the planner walks it). `npm run pre-ship` and the full lint chain not run; PR CI not seen.

## Checks
- tsc run on a7c40e2: 0 errors (whole project).
- `npx vitest run src/modules/organiser`: green (609 files) after the matchHomeShell mock fix.
- check:mojibake clean; check-knip 565 = baseline; eslint touched files: 3 pre-existing errors on untouched lines only.
- `scripts/prepush-check.mjs` does not exist here; checked by hand: PR body label lines exact; no SQL or migrations; no new entry-point scripts.

## Next steps
1. Open the PR with PR-BODY.md, add the Vercel preview URL.
2. Walk Home at 390x844: Resend (success, offline), a failed jobs read (pip "!" + hero line), Delete draft signed out.
