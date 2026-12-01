# REVIEW: website PR #2659 r1 (person template S3a model nits N1-N5, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2659-r1` from origin/main. Docs only: write `docs/review/2659-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 120 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` on main ("S2 decisions", W1 table). No design work.

## What to review
`git fetch origin feat/person-template-s3a && git diff origin/main...FETCH_HEAD` (2 files: src/modules/person-page/template/model.ts, template/__tests__/model.test.ts). Brief: `git fetch origin brief/feat/person-template-s3a && git show FETCH_HEAD:docs/briefs/person-template-s3a.md` (if missing, the nits are N1-N5 of docs/review/2658-r1.md on branch claude/review-2658-r1). Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (pure model, flag OFF). Check:
1. Instagram box now uses checkInstagramField (src/lib/instagramHandle.ts): www. and m. hosts accepted, post/reel links never a handle, blank/whitespace box = no row (no crash on null/undefined/""). Same handle in both boxes = one row.
2. Different-handle website row: href is instagramProfileUrl(handle) (https://instagram.com/<encoded handle>), so ?igsh= and other queries are dropped and nothing user-controlled sits outside the path segment.
3. Classes sort: equal start minute ties break on event_id, deterministic whatever the input order; T / space time formats still sort by real time.
4. Every N1-N5 nit from 2658-r1 is actually addressed (list each: fixed / not fixed / not needed).
5. Tests would fail if each rule broke (assert the rule, not just render). No change outside the template module; flag OFF path untouched; no raw non-ASCII punctuation in TS strings.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
