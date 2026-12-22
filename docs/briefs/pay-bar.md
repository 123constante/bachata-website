# Brief: Event page how-to-pay bar (job A: the bar)
Brief-version: 2
Branch: claude/pay-bar
Lane: normal, Opus. Repo 123constante/bachata-website. One PR.
Size: 10 files, about 350 lines
Design: https://claude.ai/artifact/BgqDfwfpNT9cjyMYKM6trZ (approved and frozen; source and exact CSS spec are on this branch under prototype/pay-bar)

## Goal
Every upcoming event on /event/:id without a Tickets button gets a solid orange bottom bar saying how to pay. The mid-page "How to pay" line goes. No database change, no switch.

## What main lacks
- extends: no pay kind for the bottom bar on the event page -- grep: payBarWords
- extends: no orange bottom bar saying how to pay -- grep: PayBar

## Files
- src/modules/event-page/bento/primaryKind.ts
- src/lib/paymentMethods.ts
- src/modules/event-page/bento/EventStickyActionBar.tsx
- src/modules/event-page/bento/InSiteTicketProbe.tsx
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/useEventPageQuery.ts
- src/modules/event-page/types.ts
- src/modules/event-page/bento/__tests__/howToPay.matrix.test.tsx
- src/modules/event-page/bento/blocks/HowToPayLine.tsx
- src/modules/event-page/bento/PayBar.tsx (new)

## What to build
0. No separate INVENTORY file: the inventory is the rule below plus the prototype spec.
1. PayBar: copy prototype/pay-bar/PayBar.tsx byte for byte to the new file. It is the approved screen; do not restyle it.
2. Parse the top-level boolean `no_door` of the snapshot payload (it is already sent by the live function) into the snapshot type, default false.
3. In lib/paymentMethods.ts add one pure function `payBarWords({ stored, noDoor, signupRule })` returning string or null, in this order:
   - signupRule `sign_up_first` (only courses carry it): "Book with the organiser first." in every case, free and door off included. `drop_in` behaves as no rule.
   - picked = parsePayment(stored) without `ticket_link`; if noDoor also without `door`.
   - free: "Free entry" (wins).
   - bank_transfer and door, with or without cash: "Tickets at the door, or pay by bank transfer".
   - door, or door and cash: "Tickets available at the door".
   - bank_transfer only: "Pay by bank transfer". cash only: "Pay in cash". bank_transfer and cash: "Pay by bank transfer or cash".
   - nothing picked: null if noDoor, else "Tickets available at the door".
   howToPayText stays for other callers; if nothing else calls it, remove it and its tests.
4. primaryKind gets a new kind `pay` and an input `payWords: string | null`. Order: buy, choose-night, quiet, pending, ticket-link, pay, directions, none. No second rule beside primaryKind.
5. Ticket probe states must stay separate: InSiteTicketProbe reports `failed` when its query errors (fetchPublicTicketTypes already throws); the 4s timeout stays its own state; `none` means a successful answer with no tickets.
   - kind `pay` is allowed only after a real `none` answer, or when in-site ticketing is not possible at all. Failed or timed out with no ticket link: no bar.
   - With NO ticket link, an answer arriving after the timeout is accepted (today it is dropped). With a ticket link keep today's behaviour exactly, and a failed probe shows the link as today.
6. EventStickyActionBar takes an opt-in prop `payWords` (default null, so the festival page is unchanged). For kind `pay` render PayBar; keep the probe mounted.
7. BentoPage passes payWords only when the page is ready and the night is upcoming: not over, not ended, not cancelled, not paused, not a removed extra date. The bar must render even when there is no ticket link and in-site ticketing is off (`showBar` today is false then). Update the comment above showBar. The words follow the night on screen.
8. Remove the mid-page HowToPayLine and delete its file. Leave the course sign-up card (SignupRuleBlock) alone: a second job removes it.
9. Tests, in howToPay.matrix.test.tsx: table test of payBarWords for every line of point 3; full BentoPage tests for: no link (bar), link (TICKETS, never the pay bar), probe failure with no link (no bar), late "none" answer with no link (bar appears), past, cancelled, paused (no bar), night switch updates the words, no "How to pay" text anywhere. Other existing tests of the bottom bar must stay green; if one must change outside the Files list, say so in the PR body.
10. At 320 px wide the longest text wraps with no sideways spill.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
