# Ticket code step, part 2 of 2: the picker (behind a new switch, off)

Branch: `claude/ticket-code-step` (continue it; part 1 added `src/lib/codeStep.ts`; same draft PR, then mark it ready).
Brief-version: 2
Size: 4 files, 400 lines

## What main lacks
- No `ticketCodeStep` switch, no saved code step in the picker, no connection or blocked-provider lines; phone Back closes the picker from any card. -- grep: ticketCodeStep

## Goal
Fewer lost ticket buyers at the email code step. Spec: `docs/design/ticket-code-step-mockup.html.md` (on branch `brief/ticket-code-step`). Its CSS, sizes and words are exact: copy them, do not reinterpret. Where the mockup element already exists in the picker, keep the picker's element. Read it with `git show origin/brief/ticket-code-step:docs/design/ticket-code-step-mockup.html.md`.

## First: INVENTORY.md (before building anything)
Write `docs/handovers/ticket-code-step-INVENTORY.md`: every field, state and option of the picker's pick, email, code and opening screens as they are today on the Website (file:line cited), what the admin app holds for this flow (expected: nothing; check and say so), what the public event page does to open the picker, and each GAP against the mockup. End the PR body with a coverage count: states in inventory / states built / states tested.

## Files
1. `src/lib/featureFlags.ts`: new `ticketCodeStep: import.meta.env.VITE_ENABLE_TICKET_CODE_STEP === 'true'`, same comment style as its neighbours.
2. `src/modules/tickets/TicketPickerB1.tsx`: all behaviour below only when the switch is on; a `codeStep` prop (default the flag) so tests pass it, like `earlyBird`.
3. `src/modules/tickets/pickerModel.ts`: the new lines and error-to-line mapping (pure).
4. `src/modules/tickets/__tests__/ticketCodeStep.test.tsx` (new).

## Behaviour (switch on)
Saved step (helpers from `@/lib/codeStep`, mode `'tickets'`):
- Remember email + send time after a successful send or resend. Never the code digits.
- `Continue` on the pick stage, signed out, with a saved step: go straight to the code card for that email, no send. Countdown = 60 s minus time since `at`, never below 0, never restarted.
- Forget it on: code accepted, signed in, "Change email", "Not you?". Sign-out already clears the key.
- Signed in, or auth not yet resolved: never restore over the confirm card. Empty or sold-out basket: stay on pick (Continue is already off). Promo code is not kept over a reload.

Error lines:
- Send: connection or timeout "No connection. Check your signal and try again."; blocked provider "This email provider is not accepted. Please use another email address."; invite only "Sign-up is invite only right now. Use the email you were invited with."; rate limited: today's line; invalid address (`email_address_invalid`): today's "Check the address" line; anything else "We could not send the code. Please try again."
- Verify: wrong code: today's line, red boxes, shake, digits cleared (as today). Rate limited: today's line, digits kept, not red. Connection or timeout: the connection line, digits kept, "Try again" button. Anything else: "Something went wrong. Please try again.", digits kept, "Try again". "Try again" re-sends the kept digits.
- Typed email and digits are never lost on any error except a wrong code.

Slow and late replies:
- 20 s timeout on send and on verify (`withTimeout` from `@/lib/codeStep`).
- A sequence ref per call: a reply for an abandoned attempt (timed out, Back, Change email, newer send) changes nothing on screen and never starts payment.
- A send that timed out, followed by a send to the same address that is rate limited: the first one did go: open the code card and remember the step with the first attempt's time.
- Verify error or timeout: check `supabase.auth.getSession()`; a session for the typed email means success: go on to payment, once (`inFlight` still guards double payment).

Back:
- Code card gets a "Back to tickets" link (mockup `.backt`; the email card already has one).
- Phone Back on the email or code card shows the tickets (pick); a second Back closes. One extra history entry for the card layer only (not one per card). Leaving the card by any other route (Back link, a price or refusal answer returning to pick) must consume that entry without closing the sheet. Close paths that exist today keep working from pick, with the sheet (`eventSheetBar`) on and off.

Switch off: today's screens and behaviour, unchanged, and nothing written to the saved step.

## Tests (each a case)
Reload = unmount, mount, Continue: lands on the code card and `signInWithOtp` was called exactly once in total; the real code then starts payment. Offline send and offline verify. Wrong code clears; 500 keeps digits and never says "wrong". Blocked provider. Late send reply and late verify reply ignored; payment started once. Timeout then 429 opens the code card. Lost verify reply with a session goes to payment. Back from email, from code, then Back again closes; Back link does not close. Change email and Not you leave no saved step. Switch off: saved step never read or written.

## Done
`npm run test:unit`, `npm run lint`, typecheck, build and the CI jobs that apply green; walk at 390x844 with the switch on in the test harness; PR ready with "Verified on real data" (shapes: ticket types on_sale/sold_out, free and paid, one night and series) and an honest "Not verified".
