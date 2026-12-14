Branch: claude/review-3168-r2
Size: 1 file, 150 lines
Brief-version: 2
Design: none (review)

# Re-review of PR bachata-website#3168: change price and times before adding a date

Head to review: 6e25d024b7c5fcbebf7b22d05e8a21c67d69b6ef (branch claude/extra-date-s3c-web-b).
Round 1 verdict BLOCK: `git show origin/claude/review-3168-r1:docs/review/3168-r1.md`.
Fix brief: `git show origin/brief/extra-date-s3c-web-b:docs/briefs/extra-date-s3c-web-b-fix.md`. Handover: `docs/briefs/extra-date-s3c-web-b.handover.md` on the branch.
Risk: money (price of a new date) and a save path. Flag `organiserExtraDate` is off. Review adversarially.
Server side (not applied yet): repo 123constante/bachata-admin, branch claude/extra-date-s3c-db2 adds the date command `occurrence.set_programme {sessions}` to `owner_add_date_v1`. If you cannot read that repo, check the payload against the read-only SELECT of `organiser_set_occurrence_programme_v1` on prod.

## What main lacks
- changes: `src/modules/organiser/p3/v2/AddDatePriceSheet.tsx` price sheet for a date not yet added -- grep: AddDatePriceSheet
- changes: `src/modules/organiser/p3/v2/AddDateForm.tsx` sends the session list -- grep: occurrence.set_programme

## Check
- B1, B2, B3 of round 1 are really fixed; each has a test that fails on the round 1 code.
- The session list sent matches what the night editor sends: every series session present, ids right, midnight crossing kept, removed sessions, untouched form sends nothing.
- A night with no stored room at a venue with 2+ rooms, and a series with sessions missing an end time: can the add still go through?
- Price fields: the handover says TicketType never carries `kind` (ticketsApi.ts TYPE_COLS), so a paid ticket that is not a night ticket would get a price field the server refuses. Say whether real data can hit this (read-only counts) and whether it blocks.
- Money: pounds to pence exact; empty, 0, bad input; locked door field.
- Phone Back closes only the open editor or sheet; typed input kept on every error; flag off changes nothing.
- Run the branch addDate tests and `npx tsc --noEmit -p tsconfig.app.json` on the branch files.

## Files
docs/review/3168-r2.md

## Output
docs/review/3168-r2.md on branch claude/review-3168-r2, first line `# Review PR #3168 r2, head 6e25d024b7c5fcbebf7b22d05e8a21c67d69b6ef`, then headings `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, `## Hard-tier: PASS` or `## Hard-tier: FAIL`, `## Findings` (blocking first, then nits, each with file:line and a failing case), `## Verified`, `## Not verified`. Change no code. Never merge or approve.
