# REVIEW BRIEF: PR #3001 (Website) S1-W2 Page name row and step, manager reason, No page yet

Kind: deep review (saves, sign-in). Read-only on code; you write ONLY the review file. Reviewer model: sonnet (builder was opus).
Repo 123constante/bachata-website. PR #3001, branch claude/organiser-s1-w2-page-name, head d06e54301b92a13e85dfa09505b8dd07e775f337 (check `git rev-parse origin/claude/organiser-s1-w2-page-name` first; if it differs, review the new head and say so).
Never run `gh api`. Plain git only. Read the original brief: `git fetch origin brief/organiser-s1-w2-page-name && git show FETCH_HEAD:docs/briefs/BRIEF-organiser-s1-w2-page-name.md`. The builder handover: docs/handovers/organiser-s1-w2-page-name.md on the PR branch.

## Review against the brief, item by item
1. `org_name` row "Page name" -> step `name-page`; never "org name". Switch OFF: nothing changes (check every touched code path is unreachable or identical when `new_rules` is false/absent; the OFF lists from the server never contain `org_name`).
2. Page name step saves through the SAME function as the Settings rename (one writer). Diff-first. Double tap sends once. Typed text never lost on any error (taken, over 80, permission, signed out, offline, other, slow answer). Back and the % bar. After success the row is gone on Review (cache keys invalidated).
3. Sign-in path: the refused-event `back` return survives (builder fixed once; verify).
4. Manager reason: seat from `useP3Home` organisers[].role. Check against the code that role is really per page and that owner wins over manager; seat unknown = today's behaviour; admin not owner unchanged; a LIVE page with a manager shows no wrong reason. Builder flagged: a manager with rows left sees the owner reason instead of "Finish the N things left" (brief-specified): say if you think that is wrong.
5. "No page yet": `status.isSuccess && !rs`. Check pending still loads, error still "That didn't load", and that an admin or a page opened through `?o=` is not wrongly sent there while the status cache is stale (race: orgId set, status success from an older cached answer without this page, then a refetch would add it).
6. F3 test truly fails if the switch call errors (mutate it to prove it).
7. No Vite flag, no create-flow / Status sheet / goLiveKeys / profileLeft / lifecycleModel edits, no hand edit of src/types/supabase.ts.
8. Test quality: run the new tests against main code (should fail) and on the branch (pass). Run `npx vitest run src/modules/organiser/p3/onboarding`.
9. Rules from CLAUDE.md: HTML entities in JSX, px tap targets, plain copy, every disabled control has a reason, no copy pointing at a missing control.

## Required output
Write the review to docs/review/review-3001.md on branch claude/review-3001 (from main).
The file must:
- name "PR #3001" and, in the first 10 lines, the literal text `head <40-char sha>` (word "head", one space, then the sha)
- list findings (severity, file:line, how to reproduce)
- contain, on its own lines, EXACTLY:
  ## Verdict: PASS            (or: ## Verdict: PASS WITH NITS | ## Verdict: BLOCK)
  ## Hard-tier: PASS          (or: ## Hard-tier: FAIL with reason)
- end with a "Not verified" list.
Push once. Last commit subject ends with [worker-done <ticket>].
