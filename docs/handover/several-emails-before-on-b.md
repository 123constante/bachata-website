# Handover: several emails before switch-on B (invites after the swap)

Ticket dt_0dd5a3e0957f. Branch `claude/several-emails-before-on-b`, base origin/main 767985d.

## What changed
- `joinModel.ts`: `DeriveInput.signinEmails?: 'loading' | readonly string[]`. With an email hint, 'loading' gives
  `checking`; otherwise the hint may match ANY listed email (S6). Absent = the signed-in email alone (flag off, unchanged).
- `JoinPage.tsx`: with `flags.severalEmails` on, an open link with an email hint reads `fetchSigninEmails()`
  (lazy import) and passes main + added emails. Failed read or server `disabled` = the main email only.
  Flag off: the query is disabled, so no extra request.
- `JoinPage.tsx` verify: `recheckStarted.current = true` now set before the account-swap wait (the race). Review
  round (1, low): if the swap gives nothing back, it is reset so a later re-check can still run.
- New test `__tests__/severalEmailsInvite.test.tsx` (11 tests): 4 FAILED on the unfixed code, all pass now.

## Verified
- vitest `src/modules/admin-organisers`: 37 files, 1213 tests pass.
- `npx tsc --noEmit -p .`: 0 errors (whole project).
- `npm run check:mojibake`: clean.

## Not verified
- No browser walk at 390x844 with the flag on: needs a real signed-in account with an added email.
- No prod shape survey (no new reads of tables; the RPC shape is the one `signinEmails.ts` already parses).
- The server still checks the main email only (`redeem_organiser_invite_v1`, `redeem_dancer_invite`): the Join tap
  for an added-email invite may still be refused until the admin ticket lands. Not worked around here, per the brief.
- Full `npm run lint` / e2e / pre-ship not run.
