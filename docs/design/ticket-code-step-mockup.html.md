# Ticket code step: exact mockup values (reference for docs/briefs/ticket-code-step-w2.md)

Builder: write INVENTORY.md first (every field, state and option, file:line), build after it, and report the coverage count.

Copy these values and words exactly. Elements the picker already has (sheet, ticket row, email field, code boxes, main button) stay as they are.

## New or changed elements
- "Back to tickets" link, last item in the code card (the email card already has it): `display:block; margin:6.75px auto 0; min-height:40px; font-size:13px; color:#5f6e66`, no underline, no border, no background.
- "Try again" button (code card, only for connection or other faults), between the error line and the resend row: the card's main button (`width:100%; height:46px; border-radius:10px; background:#14604a; color:#fff; font-size:14px; font-weight:600`), `margin:0 0 3.375px`.
- Code error line: `margin-top:6px; min-height:34px; font-size:12px; color:#b3261e`.
- Email error line: `margin-top:6px; font-size:12px; color:#b3261e`.
- Red code box border `#b3261e` for a wrong code only; otherwise `#e3e9e6`.

## Card order, code card
title "Enter the 8-digit code" > "We sent it to sam@example.com." > 8 boxes > error line > "Try again" (when shown) > "Send a new code in 41s" or "Send a new code", with "Change email" on the right > "Back to tickets".

## States (11)
| State | What shows |
|---|---|
| pick | unchanged |
| email | unchanged |
| email, no signal | "No connection. Check your signal and try again." under the field; email stays typed |
| email, blocked provider | "This email provider is not accepted. Please use another email address." |
| email, other fault | "We could not send the code. Please try again." |
| code | boxes, "Send a new code in 58s", "Change email", "Back to tickets" |
| code, wrong | "That code is wrong or expired.", red boxes, cleared |
| code, no signal | connection line, digits kept, "Try again" |
| code, other fault | "Something went wrong. Please try again.", digits kept, "Try again" |
| code, after reload | same code card, countdown carries on (e.g. "Send a new code in 23s"), no second email |
| opening | unchanged |
