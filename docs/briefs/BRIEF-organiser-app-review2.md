# Review r2: organiser app, job D (website PR #3950)

Read-only, DEEP (money: refunds). Do not change product code.

## Scope
Branch `claude/organiser-app`, head `df5d74ec1f0b96d18c50f2a59bc49f292f51c9b9`.
Only the lines job D and the fix after it changed: commits 631bffdd9, 54e4f93a7, df5d74ec1 (`git show <sha> -- src`). The main merges are not in scope.
Short re-check: nothing is refused; block only if these lines break something, with proof from current code or a command you ran. The rest is a follow-up.
Earlier review: `docs/review/3950-r1.md` on claude/review-3950-r1 (F1-F7). Handover: `docs/handover/organiser-app-d.md`.

## Look hardest at
- One refund block per cancelled night (`OrgEventScreen.tsx`, `R4NightRefund.tsx`, `refundData.ts`, `pastNights.ts`): wrong night refunded, second tap, lost reply, manager or door helper seeing money.
- Rows hidden on some events: does any screen become unreachable.
- Shared files (`ProfileSwitcher`, `SwitchSheet*`, `ProfileLoading`, `TicketList`, `DetailsRow`): anything changed outside the organiser app.
- Say whether F1 to F3 are fixed.

## Deliverable
`docs/review/3950-r2.md`, in the format given in your instructions.

## Files
- src/modules/organiser/p3/app/OrgEventScreen.tsx

## What main lacks
- the organiser app screens themselves -- #3950

## Six situations
Six situations: none (read-only review, no screen and no save).
