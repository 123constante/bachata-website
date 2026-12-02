# Handover: organiser look, tickets part C

Done: flag `organiserLookTickets` in featureFlags.ts; `tickets/look.css` (all rules under `.tix-look`); StackSheet adds `tix-look` to the panel when on; `__tests__/ticketsLookC.test.tsx` (21 tests, seen red first); inventory in docs/design/organiser-look-tickets-c-INVENTORY.md.
Left: no PR opened (gh pr is refused for this worker); open it from claude/organiser-look-tickets-c with title `feat(organiser): Who bought and refund new look (flag VITE_ENABLE_ORGANISER_LOOK_TICKETS off)`. Browser walk at 390x844 with the flag on (orders, refund full/partial/error, sales report), then fix gaps in look.css. Chevron on buyer rows not drawn (no markup moves).
Verified: `npx vitest run src/modules/organiser/p3/tickets` 38 files, 1170 tests pass (one run flaked once under load, three reruns green); check:mojibake clean; tsc: 0 errors in branch files.
Not verified: real prod shapes, phone walk, Vercel preview, code-review, full lint chain, prepush-check.
