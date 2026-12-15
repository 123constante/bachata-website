# Ticket code step: review fixes (switch stays off)

Branch: `claude/ticket-code-step` (continue it; same PR #3233, already open).
Brief-version: 2
Size: 4 files, 200 lines

## What main lacks
- The reviewed head 5a5eec8 fails CI `knip` and has three buyer bugs with the switch on; none of this is on main. -- grep: ticketCodeStep

## Goal
Fix the independent review findings below. No other change. Switch off stays identical to main. Wording and CSS unchanged. No new INVENTORY.

## Files
1. `src/modules/tickets/pickerModel.ts`
2. `src/modules/tickets/TicketPickerB1.tsx`
3. `src/modules/admin-organisers/join/joinModel.ts`
4. `src/modules/tickets/__tests__/ticketCodeStep.test.tsx`

## Fixes (each with a test where behaviour changes; new tests must fail on 5a5eec8)
1. CI `knip`: drop the unused `export` on `NO_CONNECTION_LINE`, `BLOCKED_PROVIDER_LINE`, `INVITE_ONLY_LINE`, `SEND_FAILED_LINE`, `VERIFY_FAILED_LINE` (pickerModel) and the unused `VerifyFailure` type re-export (joinModel). Run `npm run knip` (or the CI step's own command): no new findings.
2. A failed "Send a new code" is silent: the line shows `codeErr || sendErr` and `sendCode` never clears `codeErr`/`codeKind`. Switch on: clear both when a send starts, so the send's own line (offline, rate limited) shows and "Try again" goes.
3. A send abandoned by "Back to tickets" or phone Back that then succeeds is forgotten, so Continue offers the email card and the code in the buyer's inbox cannot be entered. On a late successful reply, still remember email + send time (no screen change, no payment), except when the attempt was abandoned by "Change email"/"Not you". Update the old test that asserts storage is null.
4. After a reload on the code card the history is [page, tickets, card]; reopening pushes both again, leaving two dead Back presses. Switch on: on mount, reuse an existing `eventTickets` / `eventTicketsCard` history state instead of pushing over it. Sheet flag on and off.
5. "Send a new code": `disabled={busy}`.
6. The timed-out-send memory (timeout then 429 opens the code card) only counts within 60 s of that first attempt.
7. In `codeVerifyLine`, status 500 or higher returns the retry line first, even if the message contains "otp", "invalid" or "expired".
8. Phone Back while payment is opening (`inFlight.current`) is ignored: stay on the card, keep the history entry consistent.

## Done
`npx vitest run src/modules/tickets src/lib/__tests__/codeStep.test.ts` green; typecheck 0 errors in touched files; knip step clean; push; report which tests failed before the fix.
