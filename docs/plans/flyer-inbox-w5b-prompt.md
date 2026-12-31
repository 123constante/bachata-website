Repo: https://github.com/123constante/bachata-website. Zero-context cloud worker. You NEVER merge or approve. Never --no-verify, never print secrets. Never run gh api (it stalls): plain git only. Supabase connector is READ-ONLY (SELECT only; never a write or a migration apply).

FLOW: smallest working build, one PR; walk 390x844, fix in-PR (new/changed screens: nothing spills sideways at 320). No INVENTORY/contract/critique/pack extras unless briefed.

TESTS: never delete, skip or loosen a test or assertion to get green; fix the code. If a test is truly wrong, change it and say why in the PR body.

BRANCH: work and push ONLY on `feat/flyer-inbox-w5` (create it from `main` if it does not exist; never push any other branch). FIRST `git fetch origin main` (sandbox clone can be stale).

BRIEF: 123constante/bachata-website branch brief/flyer-inbox-w5 file docs/briefs/flyer-inbox-w5.md (sha b90bdf4b741fbeedb5ef73d60fdcfcd171bc9ddd). Read it FIRST: git fetch origin brief/flyer-inbox-w5 then git show FETCH_HEAD:docs/briefs/flyer-inbox-w5.md. Follow it exactly.

BEFORE YOU STOP (even at a context gate): commit, push, leave the handover doc the brief names (any handover file goes in docs/handover/, never docs/handovers/: a required check rejects it); report head SHA, PR, checks per job, Verified / Not verified.

CONTEXT: never pass 40% of your context (owner rule). At 35% start nothing new; by 40% push your work + a handover (done/left/next steps), last commit subject ending "PARTIAL [worker-done dt_9dfcc4306048]".

CHECKPOINT: at 60% of your context limit (24%) push a proof-ready slice and open the PR, then continue; never stop PARTIAL with no PR.

PUSH EARLY: push once the work is coherent, BEFORE any long gate. NEVER end your turn with a background command running (nothing wakes a cloud session). Before stopping, `git log origin/feat/flyer-inbox-w5..HEAD` must be empty.

DEPS: no node_modules? run npm ci --ignore-scripts. Before your last push run npx tsc --noEmit -p .: ZERO errors in files you touched. Handover line: tsc run on <sha>: 0 errors in branch files; if not run, say so under Not verified. Last push: run `node scripts/prepush-check.mjs` ONLY IF it exists here, else check by hand: PR body label lines exact; Undo SQL function signature = migration CREATE FUNCTION signature; new entry-point scripts in guard TARGETS lists.

DONE SIGNAL: the orchestrator watches git (you cannot message it). As your VERY LAST action, end your final commit subject with "[worker-done dt_9dfcc4306048]" and push `feat/flyer-inbox-w5`. A worker that changes nothing pushes one empty commit with it to `claude/done-dt_9dfcc4306048`. Then report. AFTER THE DONE SIGNAL never push again, even if CI or a PR event wakes you.

VERCEL: no login pages; use VERCEL_TOKEN or report "needs owner: Vercel token".

PREVIEWS (Vercel Pro 500/day, plentiful): every push builds a preview. Do NOT put [skip preview] on a push that changes .tsx, .css or index.html (docs-only pushes may). Put the preview URL in the PR body.

PR DESCRIPTION (CI goes red on wrong labels; owner 2026-11-04): write these lines EXACTLY, each label at the start of its own line followed at once by a colon, none left as TO FILL:
## Verified on real data
- Shapes surveyed: ...
- Checks run: ...
- NOT verified: ...
## Phone QA
- Sizes checked: 390x844 ...
- Walked: ...
- Not verified: ...
Docs-only or tests-only PR (no .tsx or .css UI path): DELETE the whole ## Phone QA section; a leftover TO FILL line there makes auto-merge refuse your PR.
Before every gh pr edit save the body to body.md and run both: PR_BODY="$(cat body.md)" node scripts/check-pr-real-data-verified.mjs ; PR_BODY="$(cat body.md)" PR_FILES="$(git diff --name-only origin/main...HEAD)" node scripts/check-pr-phone-qa.mjs (exit 0 = ok, 3 = still TO FILL). Fix the body until both exit 0.

MOJIBAKE: write test regexes that match mojibake with \u escapes, never pasted characters; run npm run check:mojibake before the final push.

BEFORE YOUR LAST PUSH run these (CI fails on them most; all must pass, one already red on main: say so, leave it): npm run test:unit ; node scripts/check-knip.mjs (a new finding is usually an `export` nothing imports: drop the word) ; npm run check:dancer-area-isolation.

AUTOMERGE: docs/tests-only PR under 400 lines: gh pr edit <n> --add-label automerge-ok

BUILD RULES (top reasons reviews blocked; 251 block reports, 2026-12-31). Apply each rule that touches your change, prove it with the test named, and list in the PR body: rule number, test name, or "n/a".
1. Saves: name the busy lock, the version check and what a late reply may change. Test: hold the first request open, edit or tap again, release it; newest data stays and one write happens.
2. Merge, erase, copy, delete or date change: list every related table, column, id in jsonb and every other function writing them, each marked carried or dropped. Test: seed all of them, run every branch of the action, assert the end state.
3. Loading, error and offline: each shows what happened and a way out, never another record. Test: fail and delay each request.
4. Data shapes: handle empty, null, past, archived, past midnight, far dates and more than 100 rows. Test: one table-driven case per shape.
5. A changed function, word or rule: grep for every caller, screen and copy; change it or say why it is unaffected. Grep tests and fixtures for the old value too.
6. Typed input survives leave, Back, reload, search and a failed save. Test each.
7. A new or changed guard or check: list the ways to get past it (comments, no-op run, environment). Test: each one goes red.

SIZE-OVERRIDE (--size-ok): the orchestrator dispatched this brief above the size limit on purpose; push in slices and stop at the context gate.

Ticket [dispatch-ticket:dt_9dfcc4306048]
