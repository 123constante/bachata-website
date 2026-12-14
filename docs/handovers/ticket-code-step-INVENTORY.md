# Ticket code step — INVENTORY (brief `docs/briefs/ticket-code-step-w2.md`, v2)

Written before building. Line numbers are `main` @ d6665bd + part 1 (`src/lib/codeStep.ts`).

## How the event page opens the picker
- `src/modules/event-page/bento/BentoPage.tsx:908-910`: the sticky bar's Buy tickets sets `ticketsOpen`; renders `EventTicketsPage` when `flags.publicTicketing`, state ready, not over / cancelled / paused.
- `src/modules/tickets/EventTicketsPage.tsx:195-196`: `flags.ticketPickerB1` → `<TicketPickerB1 … onClose={props.onClose} />`.
- `TicketPickerB1.tsx:147-154`: on mount one `history.pushState({eventTickets:true})`; ANY `popstate` → `onClose()` (so phone Back closes from every card — the gap).
- `TicketPickerB1.tsx:359-369`: flag `eventSheetBar` = bottom sheet; every close is `history.back()` once (`closingRef`); backdrop tap and drag close only on pick (`:571`, `:390`).

## Stages (`TicketPickerB1.tsx:49`): `pick | email | code | open`
### pick
- Fields: per-type stepper (basket in storage, `pickerModel.loadBasket/saveBasket`, `:91`, `:144`), promo box (`:466-485`, state only — not kept over a reload), refusal / price-changed line (`:412`), cancelled note (`:411`).
- Continue (`:510`, `onContinue :289`): off when basket empty / preview origin / promo blocks (`:141-142`). Signed in (`knownEmail`, `:111`) → `startPayment` straight away (confirm bar with "Tickets go to … Not you?" `:503-507`). Signed out → email card.
### email card (`:524-537`)
- Field: email (`:528`), invalid → "Enter a valid email, like you@example.com." (`:531`).
- Send (`sendCode :309`): `signInWithOtp({shouldCreateUser:true})`, no timeout, no sequence. Error copy `pickerModel.sendCodeError :70`: rate limited → "Too many codes were asked for. Wait a minute, then try again."; everything else → "We could not send the code. Check the address and try again." (no connection / blocked provider / invite-only lines — gaps).
- Button "Continue" / "Sending…"; "Back to tickets" link (`:396`, `:536`).
### code card (`:539-549`)
- Title "Enter the 8-digit code", "We sent it to {email}.", 8 `CodeBoxes`, error line (`:543`, matches mockup CSS), resend countdown `RESEND_SECONDS=60` (`:545`), "Change email" (`:546`).
- Verify (`checkCode :319`): no timeout, no sequence; ANY error → red boxes, shake, digits cleared; copy `verifyCodeError :78`: 429 → "Too many tries. Wait a minute, then try again."; else "That code is wrong or expired." (a 500 or offline says "wrong" and clears — gap).
- No "Back to tickets" on the code card (gap). No saved step: a reload loses the code card (gap).
- Resend error is set into `sendErr`, which only the email card shows (pre-existing; fixed under the switch: shown in the code card's error line).
### open (`:554-560`)
- "Opening secure payment" / "Getting your tickets"; `startPayment :249` guarded by `inFlight`; refusal returns to pick (`:263`); bfcache `pageshow` returns to pick (`:163`).
### Not you? (`:299-307`): signs out, empty email card.

## Admin app
This flow is public-site only. The admin repo is not in this session; the picker's code step touches Supabase Auth (`signInWithOtp`, `verifyOtp`, `getSession`) and no admin-owned table, RPC or setting. Expected nothing; not checked first-hand (Not verified).

## Gaps against the mockup (11 states) → built
| # | State | Today | Built (switch on) | Tested |
|---|---|---|---|---|
| 1 | pick | as is | unchanged | yes (Back closes from pick) |
| 2 | email | as is | unchanged | yes |
| 3 | email, no signal | "Check the address" | connection line, email kept | yes |
| 4 | email, blocked provider | "Check the address" | blocked line | yes |
| 5 | email, other fault | "Check the address" | "We could not send the code. Please try again." | yes |
| 6 | code | no Back link | + "Back to tickets" (`.backt`) | yes |
| 7 | code, wrong | red, cleared | unchanged | yes |
| 8 | code, no signal | "wrong", cleared | connection line, kept, Try again | yes |
| 9 | code, other fault | "wrong", cleared | "Something went wrong…", kept, Try again | yes |
| 10 | code, after reload | lost | restored, countdown carries on, no 2nd send | yes |
| 11 | opening | as is | unchanged | yes (payment once) |

Extra states from the brief: invite-only send line, rate-limited send/verify (kept digits, not red), timeout-then-429, late replies, lost verify reply with a session, phone Back layer.
