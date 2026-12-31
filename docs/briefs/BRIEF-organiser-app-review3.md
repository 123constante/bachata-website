# Review r3: organiser app (website PR #3950)

Brief-version: 2
Size: 1 files, 40 lines


Read-only. Short re-check (money: refund button). Do not change product code.

## Scope
Branch `claude/organiser-app`, head `110f97310a4ecd5e67a52bb903322ba15732abb8`.
Only the lines changed since r2: `git diff df5d74ec1..110f97310 -- src`.
Nothing is refused; block only if these lines break something, with proof from current code or a command you ran. The rest is a follow-up.
Earlier review: `docs/review/3950-r2.md` on claude/review-3950-r2.

## Look hardest at
- No Refund button on a paid order with no card payment record (585f86cca..0fe4478e0): can any refundable order lose its button?
- People coming / Who is in when `ticket_door_list_v3` answers `not_allowed` (event has no ticket type of this page's): new wording only.
- The draft screen change for an unfinished organiser page.

## Deliverable
`docs/review/3950-r3.md`, in the format given in your instructions.

## Files
- src/modules/organiser/p3/app/OrgEventScreen.tsx

## What main lacks
- changes: the organiser app screens themselves -- grep: oa-event


## Six situations
- Signed out: n/a because this is a read-only review
- No signal: n/a because this is a read-only review
- Reload or Back: n/a because this is a read-only review
- Second save: n/a because this is a read-only review
- Account type: n/a because this is a read-only review
- Off or not loaded: n/a because this is a read-only review
