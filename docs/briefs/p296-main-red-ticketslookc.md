# P296: main red, ticketsLookC flag-on/off test

Size: 1 file, 4 lines

## Why
Main (00e1e8824, website#2724) fails one unit test:
`src/modules/organiser/p3/tickets/__tests__/ticketsLookC.test.tsx` > "face: refund, error" > "flag on differs from flag off by the tix-look class alone" (~line 75-83).
It blocks every PR. #2724 added the class `tix-look-page` (PriceSteps.tsx `className={lookClass}`, PromoSection.tsx, TicketsV2.tsx) when `flags.organiserLookTickets` is on.
The test strips only ` tix-look` (regex `/ tix-look/g`), so ` tix-look-page` becomes `-page` and a bare `class="tix-look-page"` stays, so flag-on HTML differs from flag-off.

## Do (branch `claude/p296-ticketslookc-red`)
1. In that test only, make the flag-on normalisation also remove `tix-look-page`: strip ` class="tix-look-page"` entirely, and strip ` tix-look-page` and ` tix-look` inside multi-class values. Do not weaken the assertion otherwise (still `toBe(off)`).
2. Check the same strip pattern in sibling tests (`ticketsLookD.test.tsx` and any other `tix-look` strip) and fix only if they also fail.
3. No source (non-test) file changes.

## Prove
- `npx vitest run src/modules/organiser/p3/tickets` all green.
- State honestly that no browser walk applies (test-only).

## Out of scope
Anything else. No new files.
