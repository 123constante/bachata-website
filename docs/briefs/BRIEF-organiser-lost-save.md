# BRIEF: organiser save paths lose work (P536, P531)

Brief-version: 2
Design: no layout or wording change. Use existing screens, sheets and copy only.
Size: 6 files, about 150 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/organiser-lost-save. Open one PR. Never merge or approve.
Do not touch src/modules/organiser/p3/v2/EveryBody.tsx (another job owns it).

## What main lacks
- A picked venue survives the onboarding details gate (walk 2026-12-22 on prod) -- grep: keptVenuePick
- Event-page Resend in ClassInvites has a time limit and runs offline -- grep: classResendTimeLimit

## Problem 1 (P536)
New organiser with no confirmed contact number: on the first event's details, "Change the place", pick a venue, save. `series_command_p5` refuses with `onboarding_incomplete` (missing `contact_confirm`). The gate sheet opens (src/modules/organiser/p3/onboarding/gate.ts). After the person completes it, the venue is empty: the pick is lost.
Required: after completing or closing the gate, the picked venue is still selected on screen, or is saved without picking again. Follow whatever pattern other screens already use for a gated write (see RepeatSheet `gateHeld`). Check whether the same loss happens to other fields saved through the same sheet, and cover them.

## Problem 2 (P531)
src/modules/organiser/p3/v2/ClassInvites.tsx `resend` useMutation: no time limit, no `networkMode: 'always'`. Offline it stays on Sending, then rotates the teacher's link silently on reconnect.
Required: same behaviour as Home Resend (src/modules/organiser/p3/r4/useR4Jobs.ts: `withTimeout(call, SAVE_TIMEOUT_MS)`, `resendFailure`, NO_REPLY_COPY). Offline or timed out shows the no-reply words and the button is tappable again. The error is still reported as today.

## What to build
0. Write INVENTORY.md first (docs/handover/organiser-lost-save-inventory.md): every field, state and option saved through the details sheet and the Resend button, from the current Website code, file:line cited, GAPs listed, plus the root cause of P536. End the handover with a coverage count against it.
1. Fix both, with one test each that fails on main.
2. Run src/modules/organiser tests, tsc, check-knip. Finish the handover with Verified / Not verified.

FAILURE LIST (test each): gate completed; gate closed without completing; refusal that is not onboarding (error line unchanged); Resend offline; Resend timeout then late reply; Resend closed invite.

## Files
src/modules/organiser/p3/v2/ClassInvites.tsx
src/modules/organiser/p3/onboarding/gate.ts
src/modules/organiser/p3/onboarding/GateSheet.tsx
src/modules/organiser/p3/screens/EditTray.tsx
docs/handover/organiser-lost-save.md
docs/handover/organiser-lost-save-inventory.md
