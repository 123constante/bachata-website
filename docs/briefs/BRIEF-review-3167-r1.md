Branch: claude/review-3167-r1
Size: 1 file, 150 lines
Brief-version: 2
Design: none (review)

# Deep review of PR bachata-website#3167: change venue, flyer and description before adding a date

Head to review: 8066539e79a68f3938ff274c0d3d0f765d946e3c (branch claude/extra-date-s3c-web).
Handover: `docs/briefs/HANDOVER-extra-date-s3c-web.md` on the branch.
Risk: a save path (the add-date command). Flag `organiserExtraDate` is off. Review adversarially.

## What main lacks
- changes: `src/modules/organiser/p3/v2/AddDateForm.tsx` venue, flyer and description boxes open the existing sheets -- grep: addDateOv

## Check
- An untouched form sends exactly what main sends.
- Each override reaches the command with the right keys; setting a value back to the usual one removes the override.
- Overrides never leak to another date or another series; cleared after success, Close, Open that date and Bring back.
- Idempotency key: a retry of the same request reuses it; changed values get a new one; no path creates two dates.
- Typed input is not lost on any error.
- Sheets and the phone Back button: Back closes only the sheet, and the form survives.
- With the flag off nothing changes. Existing sheets are not edited.
- A venue missing from the cached list: what the organiser sees.
- Run the branch tests and `npx tsc --noEmit -p tsconfig.app.json` on the branch files.

## Files
docs/review/3167-r1.md

## Output
docs/review/3167-r1.md on branch claude/review-3167-r1, first line `Reviewed head 8066539e79a68f3938ff274c0d3d0f765d946e3c.`, then headings `## Verdict: PASS` or `## Verdict: FAIL`, `Hard-tier: PASS` or `Hard-tier: FAIL`, `## Findings` (blocking first, then nits, each with file:line and a failing case), `## Verified`, `## Not verified`. Change no code. Never merge or approve.
