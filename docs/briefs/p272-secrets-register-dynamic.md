# P272: check-secrets-register catches dynamic secret reads and checks the tiers against the register

Size: 3 files, 160 lines

## Why
Review `docs/review/2645-r1.md` on branch `claude/review-2645-r1` (read its Findings 1, 2 and 4 first) PASSED the
Phase 3 guard with two AMBERs. Both let a Tier A secret slip past rule (g) with every check green:
1. Dynamic access is invisible: `${{ secrets[matrix.n] }}`, `${{ secrets[format('{0}_TOKEN','VERCEL')] }}` and
   `${{ toJSON(secrets) }}` in a job with no environment measure zero secrets and exit 0.
2. `tier_a` is only checked for shape. A misspelt name (e.g. `VERCEL_TOKN`) silently drops VERCEL_TOKEN from (g). Six
   entries sit in no tier.

## Do (new branch `claude/p272-secrets-register-dynamic` from main)
1. `scripts/check-secrets-register.mjs`, `collectSecrets` / `secretsInExpression` (~lines 201-217): any `secrets` token
   inside a `${{ }}` expression that the literal pattern (`secrets.NAME` or `secrets['NAME']`) does not consume (bracket
   with a non-literal key, or `secrets` as a bare value/argument such as `toJSON(secrets)`) is recorded, and rule (g)
   reports `(g) dynamic secrets access in <workflow> job <job>` unless that job is in environment trusted. Also flag
   `secrets: inherit` on a job whose `uses:` is NOT a local `./` workflow (review finding 4), same message style.
2. Same file, rule set: add a top-level `tier_b` list to the register check. Every register entry with `exists` not false
   (except GITHUB_TOKEN) must be in exactly one of `tier_a` / `tier_b`; every name in `tier_a` and `tier_b` must be a
   register entry. Violations: `(g) <name>: in no tier`, `(g) <name>: in both tiers`, `(g) <name>: tier name is not a register entry`.
   A missing `tier_b` = exit 2, like a missing `tier_a`. Update the header comment for (g).
3. `.github/automation/secrets-register.json`: add `tier_b`, sorted, holding every exists-true entry not in `tier_a`
   (e.g. CLOUDFLARE_ZONE_ID, SLACK_WEBHOOK_URL; measure, do not guess). Do not move anything into or out of `tier_a`.
4. Self-test (`--self-test`) and `tests/automationRegister.test.ts`: one case per dynamic form (matrix key, format(),
   toJSON(secrets), remote `secrets: inherit`), each red without environment trusted and green with it; tier cases (typo
   in tier_a, entry in no tier, entry in both, missing tier_b = exit 2). Run each new case against the unfixed script
   first and show it fails.

## Prove
- `node scripts/check-secrets-register.mjs` on the branch: exit 0 (zero false reds on today's workflows).
- `node scripts/check-secrets-register.mjs --self-test` PASS; `npx vitest run tests/automationRegister.test.ts` green.
- `node scripts/check-script-conventions.mjs` passes.
- PR body from the template: What, Cause / Fix, Verified (no prod data: say so), Not verified.

## Out of scope
Any workflow file, the admin repo, review finding 3 (plan-only names). No new files.
