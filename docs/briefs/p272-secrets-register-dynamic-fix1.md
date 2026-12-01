# P272 fix round 1: close the r1 AMBER on website#2649

Size: 2 files, 30 lines

## Why
Review r1 (`docs/review/2649-r1.md` on branch `claude/review-2649-r1`; read it first) PASSED with one AMBER.
`scripts/check-secrets-register.mjs` SECRET_RE (~line 209) and DYNAMIC_RE (~line 212) are case-sensitive. GitHub
expression context names are case-insensitive, so `${{ SECRETS.VERCEL_TOKEN }}` and `${{ Secrets[matrix.n] }}`
in a job with no environment pass every rule with exit 0. P272 is exactly "secrets use the guard cannot attribute";
close it here.

## Do (branch `claude/p272-secrets-register-dynamic`, PR #2649)
1. `scripts/check-secrets-register.mjs`: add the `i` flag to SECRET_RE (`/gi`) and DYNAMIC_RE (`/i`). Make sure the
   captured secret name is upper-cased (or compared case-insensitively) before register/tier lookups, so
   `secrets.vercel_token` maps to `VERCEL_TOKEN` exactly as GitHub does (if lower-case names are currently reported as
   unregistered on purpose, keep that behaviour and say so in the PR body).
2. Same script, self-test: add cases for `${{ SECRETS.VERCEL_TOKEN }}` and `${{ Secrets[matrix.n] }}` in a job
   without `environment: trusted` -> both must fail.
3. `tests/automationRegister.test.ts`: add one vitest case per form above (expect non-zero exit / the (g) message).
4. NITs from r1 (cheap, do them): a name listed twice in the same tier is reported; a non-object `tier_a_plan_only`
   gives an error naming that key.

## Prove
- `node scripts/check-secrets-register.mjs` exit 0 on the branch's real `.github/workflows`.
- the script's self-test passes; `npx vitest run tests/automationRegister.test.ts` green.
- `node scripts/check-script-conventions.mjs` passes.
- PR body: add a line for the case-insensitive fix.

## Out of scope
Any workflow file, the register entries themselves, any other script.
