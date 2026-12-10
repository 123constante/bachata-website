# REVIEW BRIEF: PR #3002 (Website) S1-W3 profile gaps stop blocking go-live (switch ON), Settings rename copy, No page yet flash

Kind: deep review (saves, sign-in). Read-only on code; you write ONLY the review file. Reviewer model: sonnet (builder was opus).
Repo 123constante/bachata-website. PR #3002, branch claude/organiser-s1-w3-profile-gaps, head fdc5501efd4efab9c19cb61646a672aa45155d8b (check `git rev-parse origin/claude/organiser-s1-w3-profile-gaps` first; if it differs, review the new head and say so).
Never run `gh api`. Plain git only. Read the original brief: `git fetch origin brief/organiser-s1-w3-profile-gaps && git show FETCH_HEAD:docs/briefs/BRIEF-organiser-s1-w3-profile-gaps.md`. The builder handover, if any: docs/handovers/ on the PR branch.

## Review against the brief, item by item
1. `GoLiveCheck.newRules?: boolean`; `fetchGoLiveCheck` asks `organiser_new_rules_on_v1` in parallel; error or non-boolean = undefined = today's behaviour. `parseGoLiveCheck` output unchanged for existing callers.
2. One helper `profileCounts = (c) => c.profileRuleApplies && c.newRules !== true`, used in showsProfileRow, goLiveReasons, goLiveGaps. With newRules false/undefined every output equals main (prove: run existing matrices; mutate the helper to prove tests fail).
3. Create flow: `useCreateSave` with ON + ready + profile gaps sends 'live' and shows no "A few details first". OFF stops as before. Switch read fails = today. Check read fails = false as today. Any path where a typed value is lost or the user is stuck?
4. Refusal path (goLiveRefusal / StatusSheet / eventPage): how newRules reaches it; shared react-query key; stale cache or switch read race; a not-ready event under ON must still name its event gaps; "none named" keeps GO_LIVE_NOT_READY.
5. Settings rename uses `renameFailureOf` / `NAME_TOO_LONG` from pageModel.ts: one copy of each message, typed name kept, double tap sends once.
6. "No page yet": `status.isSuccess && !status.isFetching && !rs`; loading stays while fetching, error still "That didn't load", admin / `?o=` path not wrongly sent there. Check it cannot hang on loading forever (refetch loop / disabled query).
7. No Vite flag, no GoLiveBar / Status sheet button edits, no hand edit of src/types/supabase.ts, no W1/W2 changes other than item 6.
8. Tests: run the new tests against main code (should fail) and on the branch (pass). Run `npx vitest run src/modules/organiser` for touched areas.
9. CLAUDE.md rules: HTML entities in JSX, plain copy, every disabled control has a reason.

## Required output
Write the review to docs/review/review-3002.md on branch claude/review-3002 (from main).
The file must:
- name "PR #3002" and, in the first 10 lines, the literal text `head <40-char sha>` (word "head", one space, then the sha)
- list findings (severity, file:line, how to reproduce)
- contain, on its own lines, EXACTLY:
  ## Verdict: PASS            (or: ## Verdict: PASS WITH NITS | ## Verdict: BLOCK)
  ## Hard-tier: PASS          (or: ## Hard-tier: FAIL with reason)
- end with a "Not verified" list.
Push once. Last commit subject ends with [worker-done <ticket>].
