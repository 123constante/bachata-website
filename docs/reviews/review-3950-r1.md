# Review PR #3950 r1, head db9b21f51e33b55946fa3eef57adf498e5187b13

Organiser app, job C. Deep review of `4ad1677a9..db9b21f5 -- src` only (jobs A and B were reviewed before).

## Verdict: PASS WITH NITS

Verdict: PASS WITH NITS

## Hard-tier: PASS

Money: the amount, the orders, the single send and the permission are right. F1 is about reaching the refund, not about refunding wrongly. It is the one to fix first.

## Findings

### F1 (follow-up, fix first): a cancelled night that is not the event's next night has no refund block
- `OrgEventScreen.tsx` draws the refund block only for `nextDate`, the first night not over, and only when that one is cancelled.
- The Events tab lists every cancelled coming night with "N orders to refund" and links it to that same event screen (`OrgEventsScreen.tsx`, `oa-coming` row). On a repeating event whose next night is on, the tap lands on a screen with no refund.
- The day after a cancelled night the block goes too. The screen it replaces (`R4Night` with `refundNightsOf`) kept up to 3 cancelled nights, from 28 days back.
- Proof: two throwaway cases in the `orgAppC` harness (next night on + later night cancelled; cancelled night one day past). No refund block in either.
- Production, counts only: 95 cancelled nights from 28 days ago on; 86 are not the event's next night, over 16 live events. None of the 95 has a paid order today.
- Why not a block: no paid order is affected now; nothing wrong is sent; read from code, single orders can still be refunded from the editor (Edit, the date, who bought: `EditorV2` > `SoldSheet` > `RefundSheet`), and cancelled dates get a block there or on the tickets list with `organiserRefundOnNight` / `organiserRefundOnList`. The night choice for a repeating event also dates from job A.
- Fix: draw one block per night from `refundNightsOf(...)`, or link the cancelled row to that night. Fix it before a repeating event with paid tickets has a night cancelled.

### F2 (nit): "No paid tickets to refund." can be untrue
When every paid order left is either on several nights or has no Stripe record, `ordersToRefund` is 0 and look "app" prints that line. Run with the server's shape:
- several nights: the line stands directly above "Ana, 1 ticket, £10, Refund";
- no Stripe record: the line stands alone and the paid order is not shown. The other looks list it. Production has 12 paid orders with money and no Stripe record.

### F3 (nit): "Tap Refund everyone again later" with no such button
If all paid orders were refunded but closing the free ones failed (`freeFailed`), nothing is left to refund, so the button is gone while the message asks for it. The older looks have the same fault.

### F4 (nit): the day after a night, with the next night cancelled
The card says CANCELLED for the next night, but `occ` is last night's, so "People coming" shows last night's list under it.

### F5 (nit): "Orders and all ticket settings" shows no orders for a live event
The row opens `TicketList`, which offers "See who bought" only when the event has ended (`canSee`).

### F6 (nit): Tickets and prices if the home read fails
`org` is then unknown, the types read never starts and the screen stays on loading (read from code, not run).

### F7 (nit): the loading screen still draws four tabs
`ProfileLoading` shows Home / Events / Tickets / You with icons; the real bar is now three words.

## Checked, no fault found
- **Amount and orders.** Look "app" shows and sends the server's own `orders_to_refund` and `pence_to_refund`. The live `ticket-refund-night` works the plan out again and answers 409, sending nothing, if either moved or the night is not cancelled. Orders on several nights or with no Stripe record are left out of both the total and the send.
- **Second tap.** A ref lock plus disabled buttons; the test sees one call. The server's Stripe key is per order.
- **Lost reply.** Says it could not confirm, closes the question, reads again; the button is off while reading. A reload starts from the server's list.
- **Who sees money.** The block is drawn for the owner only, and the live plan function answers `not_allowed` to anyone who may not handle money. Managers read ticket counts, not the money summary.
- **Ticket shape.** The screen now reads `ticket_types` rows through `useSeriesTypes`. For a manager the summary still runs (counts), so loading ends. Production statuses are on_sale, draft and paused; all five have a label.
- **Stop sales.** A lost reply says unsure, a refusal says nothing changed, a part save says so; the list is read again each time.
- **Sale close dates.** A start already past is no longer prefilled; it is compared on the London clock, as stored.
- **Festivals and midnight.** The live `organiser_home_v1` sends `end_date` as first day + programme span. Every non-festival event in production has span 0, so a social that ends after midnight is not "on today" all the next day. "Today" still turns at 00:00 London, so after midnight that night becomes YESTERDAY and "Check people in" leaves the screen; unchanged by job C.
- **Who lands where.** `liveTonightIds` only gains the later days of a running festival; cancelled nights stay out.
- **CSS.** `orgApp.css` rules sit under `.oa*`; the new `r4.css` rules under `.r4-tabs-you`, used by the organiser bar and its loading screen only. No dancer screen changes.

## Checks run on this head
- `npx tsc --noEmit -p tsconfig.app.json` after `react-router typegen`: 0 errors.
- Vitest, organiser app / dash / r4 / tickets / shared and `src/lib`: 352 files, 10277 passed, 2 skipped, 0 failed.
- `check-knip`, `check:dancer-area-isolation`, `check:mojibake`: pass.
- Merges with main (`f22587f`) without conflict.

## Verified
Live function bodies and production shapes (read only, counts only); the code paths above; F1 and F2 by running them.

## Not verified
No browser walk, no real refund, no signed-in session, no full unit or e2e run, no GitHub check results, and which feature flags are on in Vercel.
