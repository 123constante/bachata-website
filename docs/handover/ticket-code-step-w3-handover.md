# ticket-code-step W3 handover (review fixes, switch off)

Brief: `brief/ticket-code-step:docs/briefs/ticket-code-step-w3.md` (v2). Fix commit: d5fab2d.

## Fixes
1. knip: the five line constants in `pickerModel.ts` are no longer exported; `joinModel.ts` drops the `VerifyFailure` re-export (`classifyVerifyError` stays: `JoinPage.tsx` imports it). `node scripts/check-knip.mjs`: 565 findings, baseline 565, PASS.
2. `sendCode` (switch on) clears `codeErr` / `codeKind` when a send starts.
3. A late successful send after Back to tickets / phone Back is remembered (email + send time, no screen change, no payment). Not after Change email / Not you (`dropSends`), and not when a newer send has started (`sendStarts`).
4. On mount (switch on) an existing `eventTicketsCard` state is reused (and consumed by the stage effect with a swallowed back); an existing `eventTickets` state is reused with no push.
5. "Send a new code": `disabled={codeStep && busy}` (switch off unchanged).
6. The timed-out-send memory only counts when the new attempt starts within 60 s of the timed-out one.
7. `codeVerifyLine`: status >= 500 returns the retry line before the classifier.
8. Phone Back while `inFlight` (switch on) is ignored: the popped entry (card or tickets) is pushed back.

## Tests (ticketCodeStep.test.tsx): 11 new failed on 5a5eec8
verify 503 "otp invalid"; late success after Back (updated old null-storage test); late success after phone Back; failed resend line + no Try again; resend disabled while busy; 60 s window; Back during payment; reload reuse on card entry and on tickets entry, each with sheet flag on and off.
One new guard test passes on both (late resend after Change email is not remembered): it pins the exception in fix 3.

## Verified
- `npx vitest run src/modules/tickets src/lib/__tests__/codeStep.test.ts src/modules/admin-organisers/join`: 52 files, 1852 tests green.
- `npx tsc --noEmit -p .`: 0 errors in touched files. `npm run check:mojibake`: clean. knip guard: PASS.

## Not verified
- No browser walk at 390x844; no real-phone history check (jsdom history only). No prod data survey (no data shape changed; switch stays off).
- Full `npm run pre-ship` and the full CI job list were not run.
