# Handover: nightly self-serve and ambassador gate check (P599)

Brief: `docs/briefs/BRIEF-self-serve-check.md` on `brief/self-serve-check-s1`.

## What changed
- `scripts/check-self-serve-contract.mjs` (new, exactly the brief's script).
- `.github/workflows/db-contract-check.yml`: one step before "Failure notification".
- `package.json`: `check:self-serve`, `check:self-serve:self-test`.
- `scripts/prove-entry-point-dispatch.mjs`: one TARGETS line. Not in the brief's file
  list: without it `prove:entry-point` exits 2, and `architecture-guard.yml` runs it on PRs.

## Verified
- Self-test: 9 of 9 cases.
- Live run against prod with the public anon key: all three PASS, exit 0.
- `check:script-conventions` (and its self-test), `prove:entry-point` (106 entry points) and
  its self-test.
- `check-knip` (557, baseline 557) and `check:dancer-area-isolation`.
- `test:unit`: 42237 passed, 17 failed, 26 skipped. The 17 are in 5 files (four live-DB
  contract files and `integrityCouldNotRun`); the same 5 files fail 17 tests on `origin/main`
  in this container.

## Not verified
- The step has not run inside GitHub Actions (nightly 06:00 UTC or manual dispatch only).
- Whether the workflow secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are
  set as expected (existing steps already use them).
- No review receipt: a low `/code-review` returned no findings but minted no stamp, so
  `node scripts/ship-gate.mjs` is red ("no valid review stamp"). `.githooks` files are not
  executable in this container, so the pre-commit and pre-push hooks did not run.

## PR description

The bot opens the PR with TO FILL lines and this session cannot edit it. Paste this in:

```
## Verified on real data
- Shapes surveyed: prod returns healthy=true for all three gate RPCs, and anon holds EXECUTE on each (read-only SELECT).
- Checks run: live script run against prod with the anon key (3 PASS, exit 0); self-test 9/9; check:script-conventions and its self-test; prove:entry-point (106) and its self-test; check-knip (557, baseline 557); check:dancer-area-isolation; test:unit (42237 passed, 17 failed in 5 files; the same 17 fail on origin/main in this container).
- NOT verified: the workflow step has not run in GitHub Actions; the 5 failing test files were not made green here.
```
