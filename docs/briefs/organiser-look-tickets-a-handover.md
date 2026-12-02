# Handover: Tickets tab new look (part A)

Branch `claude/organiser-look-tickets-a`. Flag `organiserLookTickets` (env `VITE_ENABLE_ORGANISER_LOOK_TICKETS`), OFF.

Done: inventory (`docs/design/organiser-look-tickets-a-INVENTORY.md`), matrix test written first (12 red for flag ON before the build), `R4TicketsV2.tsx`, `StripeStatusCardV2.tsx` (shown via `look` prop on `StripeStatusCard`, so Home is untouched), flag branches in `R4Tickets.tsx` and `DraftTicketsCard.tsx`. Share: no share handler exists on this screen, so the one big button is "Price and batches".
Tests: `npx vitest run src/modules/organiser/p3/r4` = 33 files, 542 passed. Flag-OFF markup pinned by snapshots recorded from main before the build. `npm run check:mojibake` clean. Typecheck: 0 errors in branch files (repo has unrelated existing errors in ticketPickerB1.test.tsx).

Not verified: no 390x844 browser walk, no real-data shape survey this run, no PR opened (gh porcelain is refused here; open the PR from the branch with title `feat(organiser): Tickets tab new look (flag VITE_ENABLE_ORGANISER_LOOK_TICKETS off)`), CI not seen.
Next: owner walk with the flag on; parts B, C, D reuse the switch.
