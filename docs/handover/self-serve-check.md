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

## Not verified
- The step has not run inside GitHub Actions (nightly 06:00 UTC or manual dispatch only).
- Whether the workflow secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are
  set as expected (existing steps already use them).
