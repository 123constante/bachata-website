# Handover: home-jobs-fixes

## Round 2 (ticket dt_506f2d427cd9, brief BRIEF-home-jobs-fixes-r2.md)
Branch `claude/home-jobs-fixes` from eb3cac0. Same PR (#3549), body in `PR-BODY.md`; inventory round 2 in `INVENTORY.md`.

### Done
- A: Resend sheets queue per invite with request sequence (`lostReadyQueue`); stale replies dropped, never clear a newer error; sheet keyed by sequence.
- B: sign-out (SIGNED_OUT auth listener) clears kept link and error wherever the user is.
- C: sheet drawn only on match Home and not pushed; kept state survives.
- D: failed Resend reports `save_failed` once per tap.
- Tests: 6 new/changed cases failed on eb3cac0, pass now. /code-review (low, one round): no findings.

### Checks
- tsc run on 92ab5c5: 0 errors in branch files (whole project 0; code unchanged since 7a02ad9).
- `npx vitest run src/modules/organiser`: 609 files green.
- check:mojibake clean; check-knip 565 = baseline (needed `npm ci --ignore-scripts`: node_modules lacked @cloudflare/vite-plugin).
- `scripts/prepush-check.mjs` does not exist here; PR body label lines checked by hand (unchanged headings).

### Not verified
- No browser walk was run (390x844 / 320 not walked).
- PR body not applied to the PR: `gh` is not usable here; the planner sets it from PR-BODY.md.
- PR CI checks not seen from this worker; `npm run pre-ship` not run.

### Next steps
1. Planner: set the PR body from PR-BODY.md, watch CI.
2. Walk Home at 390x844: two Resends with a late first reply; Resend then a pushed page then back.
