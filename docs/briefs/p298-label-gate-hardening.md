# P298: harden the `review-label-gate` check (website#2729 follow-up) before any ruleset requires it

Size: 4 files, ~220 lines

## Why
The independent review of #2729 found the gate can be spoofed or can fail open. Fix all of it first. The check stays NOT required in this PR (no ruleset change).

## Do (branch `claude/p298-label-gate-hardening`)
1. `.github/workflows/review-label-gate.yml`: change trigger to `pull_request_target` (same types, branches [main]). Check out `ref: main` ONLY (never `github.event.pull_request.head.*`, never PR code), with `persist-credentials: false`. Permissions stay contents/pull-requests/issues read, add `statuses: read`. The workflow definition and script now always come from main, so a PR cannot edit its own gate. Update the header comment: pull_request_target is safe here because only main is checked out and the script only reads the API.
2. `scripts/review-label-gate.mjs` (keep exported pure `decide({pr, labelEvents, statuses, files})`, fail closed):
   - Review-branch bypass (N1): PASS only when head ref starts `claude/review-` AND `pr.head.repo.full_name === pr.base.repo.full_name` AND `pr.user.login === 'kiki-claude-bot'` AND every changed file (GET pulls/{n}/files, paged) has a path starting `docs/review/`. Otherwise no bypass; fall through to the label rule.
   - Dependabot bypass unchanged but also require same-repo head.
   - Label rule keeps: label present, newest `labeled` event actor is `kiki-claude-bot`.
   - Replace the committer-date comparison (N2) with a SHA-bound signal: GET repos/{r}/commits/{head.sha}/statuses must contain a status with `context: 'review-passed'`, `state: 'success'`, `creator.login: 'kiki-claude-bot'` (newest status of that context decides). No such status at the CURRENT head sha = FAIL ("no bot review status at this head"). Remove the commits fetch and the `?? commits[last]` fallback.
   - Pagination (events and files): fail closed if page 30 is still full (no silent truncation).
   - Any fetch error or missing field = FAIL, as today.
3. `.github/CODEOWNERS` (new): `/.github/workflows/review-label-gate.yml`, `/scripts/review-label-gate.mjs`, `/scripts/__tests__/review-label-gate.test.mjs`, `/.github/CODEOWNERS` owned by `@123constante`. Say in the PR that CODEOWNERS only bites once a ruleset requires code-owner review.
4. `scripts/__tests__/review-label-gate.test.mjs`: update existing tests and add: spoofed `claude/review-x` branch from a non-bot author fails; same branch from a fork (different head repo) fails; review branch touching a file outside `docs/review/` fails; label ok but no status at head fails; status at an OLD sha only fails; status by non-bot creator fails; status state `failure` fails; truncated pagination (page 30 full) fails; fetch error fails.

## Prove
- `node --test scripts/__tests__/review-label-gate.test.mjs` green (same runner as today); `npm run lint` and workflow-lint pass.
- State in the PR: still NOT a required check. `review-passed.mjs` (bot side, outside this repo) will start posting the `review-passed` commit status at the head sha in a separate change; until then the check reads FAIL on every PR, which is fine because it is not required.

## Out of scope
Rulesets, branch settings, secrets, any other workflow, queue-worker, review-passed.mjs.
