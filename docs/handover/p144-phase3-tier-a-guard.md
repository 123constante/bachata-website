# Handover: P144 Phase 3, Tier A guard (rule g) -- dt_2488bf76ec30

Brief: `docs/briefs/p144-phase3-tier-a-guard.md` on branch `brief/p144-phase3-tier-a-guard` (sha 1dbc32fe).
Branch `claude/p144-phase3-tier-a-guard`, PR #2645 (opened by bot-pr.yml with the stub body).

## Done
- Rule (g) in `scripts/check-secrets-register.mjs`, `tier_a` + `tier_a_doc` in the register, 10 self-test cases,
  11 vitest cases, docs paragraph in `docs/automation-foundations.md`.
- Measured on main: 30 Tier A reader jobs, all on `trusted`, zero (g) violations. No open readers.

## Left / next steps (needs the orchestrator or owner)
1. PASTE the body below into PR #2645 (this worker may not run `gh api`; it was checked locally with
   both body checkers: exit 0 / exit 0). The Phone QA section is deliberately absent (no UI path).
2. Watch PR #2645 CI. The register is a GUARD path: owner Approve at head.
3. Not docs/tests-only, so no `automerge-ok` label.

## PR body (paste as-is)

P144 Phase 3: guard that every Tier A secret reader runs in GitHub environment `trusted`.

## What rule (g) checks
`scripts/check-secrets-register.mjs` gains rule (g). For every workflow job that reads a secret named in the register's new top-level `tier_a` list (found with the existing `collectSecrets` on the whole job: step `env` / `with` / `run`, job `env`, a reusable-workflow call's `secrets:`; plus the workflow-level `env:`, which counts against every job), the job must declare `environment: trusted` (string form) or `environment: { name: trusted, deployment: false }` (object form). Object form without `deployment: false` is a violation (GitHub would create deployment records and fire `deployment_status` workflows). Violation text: `(g) <SECRET>: <workflow> job <job> reads a Tier A secret without environment trusted (deployment: false)`. A missing or empty `tier_a` (or a non-name in it) = exit 2, never a silent pass. Rules (a)-(f) unchanged.

Files: `.github/automation/secrets-register.json` (`tier_a` sorted, 24 names + `tier_a_doc`; GUARD path, owner Approve at head), `scripts/check-secrets-register.mjs` (rule g, header, self-test), `tests/automationRegister.test.ts`, `docs/automation-foundations.md` (one paragraph), plus the handover doc.

## Test table
| Case | Expected | Self-test | Vitest |
|---|---|---|---|
| string form `environment: trusted` | ok | yes | yes |
| object form `name: trusted, deployment: false` | ok | yes | yes |
| object form without `deployment: false` | violation | yes | yes |
| object form `deployment: true` | violation | yes | - |
| no environment | violation | yes | yes |
| environment `production` | violation | yes | yes |
| Tier B reader without environment | ok | yes | yes |
| workflow-level `env:` reads Tier A | violation (every job without trusted) | yes | yes |
| reusable-workflow call `secrets:` passes Tier A | violation | - | yes |
| `tier_a` missing / empty | exit 2 | yes | yes |
| main's real workflows | zero (g) | - | yes |

Each self-test case that expects 1 must fail on (g) violations alone. Mutation check: disabling the trusted test turned 5 self-test cases red.

## Measured result on main
53 workflows, 89 jobs: **30 Tier A reader jobs, all on environment `trusted`, zero (g) violations.** No open readers, no allowlist.

Note: GitHub does not allow `environment:` on a job that calls a reusable workflow, so a caller passing a Tier A secret through `secrets:` can never pass (g); the called workflow's jobs must hold the environment instead. Main has no such caller today.

## Verified on real data
- Shapes surveyed: main's real `.github/workflows/*.yml` (53 workflows, 89 jobs) parsed by the checker: 30 jobs read a Tier A secret, every one has environment trusted (deployment: false), zero (g) violations. No DB data is involved (CI guard only), so no Supabase survey.
- Checks run: `npm run check:secrets-register` (exit 0), `check:secrets-register:self-test` (51 cases pass), `npx vitest run tests/automationRegister.test.ts` (93 pass), `check:script-conventions`, `check:mojibake`, `check:integrity` (all exit 0), eslint on the touched files (clean), `npm run typecheck` (3 errors, all in `src/modules/tickets/__tests__/ticketPickerB1.test.tsx`, the same 3 on main; 0 in branch files).
- NOT verified: `npm run lint` locally: both secrets-register links PASS; 4 of 36 links fail (check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing), all on `src/` files this PR does not touch, and the same 4 fail on origin/main c1d287a. PR #2645 CI jobs were not watched to completion, and this body was not pasted in (`gh api` is off-limits for this worker; the bot opened the PR with the stub body). No Vercel preview URL: no UI file changed. The admin repo is not covered (follows later, per the brief).

P144 Phase 3.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAxVkjDdo3JiTsFU7E
