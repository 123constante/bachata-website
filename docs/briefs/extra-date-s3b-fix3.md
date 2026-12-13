# Brief: extra date S3b fix3: knip unused export (flag organiserExtraDate, off)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (#3163).
Size: 1 file, 1 line
Design: docs/design/extra-date/ on branch brief/extra-date-s3b (no visual change).

## Goal
The knip check passes at bd1bb858: "exports | src/modules/organiser/p3/v2/AddDateForm.tsx | CONFLICT_WAIT_MS".

## What main lacks
- the 10s conflict wait cap -- grep: CONFLICT_WAIT_MS

## Step 0: inventory first
Before changing code, write INVENTORY.md in your scratch area (not committed): every use of CONFLICT_WAIT_MS, file:line cited, GAPs listed. End your final message with a coverage count.

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx (new)

## What to build
1. Line 49: remove the word "export" from CONFLICT_WAIT_MS. Nothing else.

## Do NOT touch
Anything else. Calendar files, supabase/**, workflows, scripts/**, .env*, knip.json, the knip baseline.

## Done when
node scripts/check-knip.mjs passes; tsc 0 errors in the touched file; no handover file; last commit subject ends with the [worker-done ...] marker. Do not edit the PR title or body.
