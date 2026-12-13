# Brief: extra date S3b fix6: two type errors in seriesModel.ts (flag organiserExtraDate, off)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (#3163).
Size: 1 file, 1 line
Design: no visual change.

## Goal
`npx tsc --noEmit -p tsconfig.app.json` (or the repo's app tsconfig) reports no errors in src/modules/organiser/shared/seriesModel.ts. Today line 159 and 160 raise TS2339: `extra_coming` and `extra_cap` do not exist on the type of `root`.

## What main lacks
- the two fields on the root cast -- grep: extra_coming

## Step 0: inventory first
Before changing code, run the type check and write INVENTORY.md in your scratch area (not committed): every type error in files this branch changes against origin/main, file:line cited. CI does not run the type check, so run it yourself with `tsc -p` on each tsconfig that includes these files. End your final message with a coverage count.

## Files
- src/modules/organiser/shared/seriesModel.ts (new)

## What to build
1. At line 115, add `extra_coming?: unknown; extra_cap?: unknown` to the type of the `raw` cast that makes `root`.
2. Fix nothing else unless Step 0 shows another error introduced by this branch; then fix it the smallest way and say so.

## Do NOT touch
Calendar files, supabase/**, workflows, scripts/**, .env*, any CSS.

## Done when
Zero new type errors in branch files against origin/main; existing tests pass; no handover file; last commit subject ends with the [worker-done ...] marker. Do not edit the PR title or body.
