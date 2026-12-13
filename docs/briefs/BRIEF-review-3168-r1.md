Branch: claude/review-3168-r1
Size: 1 file, 150 lines
Brief-version: 2
Design: none (review)

# Deep review of PR bachata-website#3168: change price and times before adding a date

Head to review: 3e20a8c34f0f8f572776c48601e44e8e8b764d54 (branch claude/extra-date-s3c-web-b).
Handover: `docs/briefs/extra-date-s3c-web-b.handover.md` on the branch.
Build brief: `git show origin/brief/extra-date-s3c-web-b:docs/briefs/extra-date-s3c-web-b.md`.
Risk: money (price of a new date) and a save path. Flag `organiserExtraDate` is off. Review adversarially.
Server side: `owner_add_date_v1` accepts date commands including `{ kind: 'ticket.night_price', payload: { ticket_type_id, price_pence } }` (admin repo migration 20270325120000, live on prod; refused price rolls back the whole add; price 0 is refused).

## What main lacks
- changes: `src/modules/organiser/p3/v2/AddDatePriceSheet.tsx` price sheet for a date not yet added -- grep: AddDatePriceSheet
- changes: `src/modules/organiser/shared/addDate.ts` night price command -- grep: ticket.night_price

## Check
- An untouched form sends exactly what main sends.
- Price: pounds to pence exact (no float error), empty, 0, negative, huge, comma, more than 2 decimals; only the series' on-sale ticket types; which ticket gets the price when there are several; price never leaks to another date or series.
- Times: end past midnight, only one time set, setting back to usual removes the override, times reach the command with the right keys.
- Server refusal messages shown in plain words, typed input kept on every error.
- Idempotency key: a plain retry reuses it, any changed value gets a new one, `idempotent_replay` handled; no path creates two dates or says a price was set when it was not.
- Review nits of #3167 fixed: clearing the description shows the same thing the date will really get; a new-venue save finishing after Back does not apply.
- Phone Back closes only the sheet; form survives. With the flag off nothing changes.
- Sheet and lines against the frozen spec (`git grep -l night_price docs`, and the build brief).
- Run the branch tests and `npx tsc --noEmit -p tsconfig.app.json` on the branch files.
- Note the diff is about 405 lines: say if anything is outside the brief.

## Files
docs/review/3168-r1.md

## Output
docs/review/3168-r1.md on branch claude/review-3168-r1, first line `Reviewed head 3e20a8c34f0f8f572776c48601e44e8e8b764d54.`, then headings `## Verdict: PASS` or `## Verdict: FAIL`, `Hard-tier: PASS` or `Hard-tier: FAIL`, `## Findings` (blocking first, then nits, each with file:line and a failing case), `## Verified`, `## Not verified`. Change no code. Never merge or approve.
