# REVIEW: website PR #2658 r1 (person template S2a model fixes, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2658-r1` from origin/main. Docs only: write `docs/review/2658-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 150 lines (the review doc).
Design: spec = `docs/person-page/ARC.md` on main plus the ARC.md change in this PR. No design work.

## What to review
`git fetch origin feat/person-template-s2a && git diff origin/main...FETCH_HEAD` (4 files: template/model.ts, template/__tests__/model.test.ts, docs/person-page/ARC.md, docs/person-page/S2a-pr-body.md). Brief: `git fetch origin brief/feat/person-template-s2a && git show FETCH_HEAD:docs/briefs/person-template-s2a.md`. Put the PR head sha in the doc as `head <sha>`.

Depth: QUICK (pure model, flag OFF). Check:
1. W1 website-is-Instagram rule: a website_url on instagram.com (any case, www or not, with query/trailing slash) becomes the Instagram row when instagram is empty; same handle as instagram = one row only; different handle = keep both, honest labels; post/reel links (/p/, /reel/) never turned into a handle. Prod shapes: 60 website_url, 47 IG links, 40 instagram empty, 7 both (6 same, 1 differs), 0 post/reel.
2. stripInstagram: @, URL forms, trailing slash, query, mixed case; never returns empty string as a handle; href built from the handle is https://instagram.com/<handle> with nothing user-controlled outside the path segment (no javascript:, no injection via handle).
3. N1 levels dropped, N2 languageLine (empty list = no line, not an empty string row), N5 sort stable and deterministic, N4 fixture matches real prod shapes.
4. No change outside the template module except docs; flag OFF path untouched; no hex colours, no raw non-ASCII punctuation in TS strings.
5. Tests would fail if each rule broke (assert the rule, not just render). ARC.md S2 decisions (N8 no emit on tab taps, S1b-N1 skeleton body accepted, W1 table) agree with the code.
6. Is `docs/person-page/S2a-pr-body.md` fine to land (same pattern as S1b-pr-body.md on main)? Nit only.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
