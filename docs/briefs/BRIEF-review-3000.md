# BRIEF: independent review of PR #3000 (Organiser S1-W1: every "things left" screen reads switch organiser_new_rules, one shared list)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #3000, branch `claude/organiser-s1-w1-switch-list`, head d02be951bad15fb8cca489f37353fc0418bf715b. Fetch with `git fetch origin claude/organiser-s1-w1-switch-list`, check `git rev-parse FETCH_HEAD` equals that sha (else review the newer head and say so). Compare against `origin/main`.
Spec: branch `brief/organiser-s1-w1-switch-list`, file `docs/briefs/BRIEF-organiser-s1-w1-switch-list.md`. Builder handover: `docs/briefs/HANDOVER-organiser-s1-w1-switch-list.md` on the PR branch. Do NOT use `gh api`; use git fetch + git show.

Deep tier: sign-in gate and counts shown to organisers. DB switch `organiser_new_rules` is OFF in prod and stays OFF; OFF must be byte-identical to main. Admin A1 (city in the ON list) is merged and applied in prod.

## Check
1. OFF identical: with `new_rules` false/absent, `graceStatusFrom` and `pageModel.reviewStatusFrom` give exactly main's output. Prove by reading and by the matrix test's frozen copies.
2. ON: only the page's own `missing` is used. Verify that the server never puts personal codes in `organisers[].missing` (read admin migration 20261209105356 slim file ~:76-136 on admin main).
3. Switch read failure: whole read fails, never guesses OFF or ON; screens show their retry state. Check both fetch paths (`statusQuery.ts`, `pageApi.ts` status(id)). Any extra request on every Home load? Say the cost.
4. Every place a number/list is shown (Home banner, You row, page line, gate sheet/gateRule, Review, Join Done): same count for same page. List each by file:line; name any not following the shared mapping.
5. `complete` vs `left` can disagree anywhere? (HANDOVER point 3.)
6. Tests: run `npx vitest run src/modules/organiser src/modules/admin-organisers`, `npx tsc --noEmit -p .`, `npm run check:mojibake`. Run the new switchList matrix against main's source and confirm which fail. Run 5+ mutations (drop new_rules branch, swap ON/OFF, switch read removed from one path, count from person list under ON, error swallowed to OFF) and name survivors. The builder says 5 lint links are red on untouched files: run them on origin/main and PR head, say if the PR adds red.
7. Scope: 11 files, about 217 lines, no migration. Anything outside the brief?
8. Say plainly whether anything stands in the way of merging with the switch OFF.

## Output
Write the review to docs/review/3000-r1.md on branch claude/review-3000-r1 (from main).
The file must:
- first line `# Review PR #3000 r1`, and in the first 10 lines the literal text `head d02be951bad15fb8cca489f37353fc0418bf715b` (word "head", one space, the sha)
- list findings: Blocking, Fix before merge, Nits, Checks (numbered as above, with what you ran), Not reviewed
- contain, on their own lines, EXACTLY:
  ## Verdict: PASS            (or: ## Verdict: PASS WITH NITS | ## Verdict: BLOCK)
  ## Hard-tier: PASS          (or: ## Hard-tier: FAIL with reason)

Push once. Last commit subject ends with [worker-done <ticket>]. Plain words, no secrets, never print a token.
