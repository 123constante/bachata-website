# Handover: Add next month, Skip link on a stale sheet (P526)

Ticket dt_3f16f79c2b4d. Branch `claude/add-next-month-stale-skip`.

## Change
`AddMonthSheet.tsx`: when the refusal is a version conflict and the re-read course holds one of
the draft dates, the note and its Skip link come from `monthProblem`. Two screen tests added to
`addMonth.screen.test.tsx`. No new copy.

## Verified
See "Verified on real data" and "Phone QA" below. The walk used a temporary spec, not committed.

## Not verified
See the NOT verified and Not verified lines below. No preview URL was read.
`scripts/prepush-check.mjs` is not in the repo.

## PR body to paste
The bot opens the PR with TO FILL lines. This session was told not to use `gh api`, so it could
not edit the body. Replace the stub with this and add the preview URL:

````markdown
Add next month (P526): on a stale sheet the taken-date line and "Skip this date" now replace the version conflict line, so Add is never disabled with no visible reason.

## Verified on real data
- Shapes surveyed: prod courses, read-only counts: live 10 (2 with future dates, 1 with removed dates), ended 8, archived 2; none without a class total
- Checks run: 69 add-month unit and screen tests (both new ones failed on the unfixed code), tsc, mojibake, knip, browser walk at 390x844
- NOT verified: a real stale refusal from the production server (nothing was written to prod), the full CI suites, a real phone

## Phone QA
- Sizes checked: 390x844 (Chromium against the organiser fake)
- Walked: All dates, Add next month, Add refused with a version conflict, taken-date line, Skip this date, Add enabled; no sideways scroll
- Not verified: other sizes, iOS Safari, the deployed preview
````
