# Inventory: brief B (quick row + ticket sheet), flag eventSheetBar

Bar states (`primaryKind.ts`): buy, choose-night, quiet, pending, ticket-link, directions, none. Under the flag, BentoPage passes `directionsUrl=null` on ended, cancelled and paused nights, so those nights get kind `none` and no bar (`BentoPage.tsx`, the EventStickyActionBar props).

Row buttons (`EventQuickActions.tsx`):
- Directions: hidden when the big button is already Directions, and on ended or cancelled nights.
- Calendar: hidden on ended or cancelled nights, and when the occurrence has no startsAt.
- Share: always shown.

Sheet stages (`TicketPickerB1.tsx`): pick (handle shown, backdrop and drag close), email and code (no handle, backdrop tap ignored), open (spinner, no handle).

Close paths: Back button, backdrop tap (pick only), drag over 80px (pick only), phone Back. All of them go through `history.back()`, then popstate, then onClose. A pointercancel only resets the drag.

Ticket type states covered by the matrix: on sale, not open yet, closed, paused, free, per-night. Admin status `draft` is never public.

GAPs:
- A paused SERIES still shows Directions and Calendar in the row, as the brief specified. The bar shows nothing on such a night. Owner call.
- The Directions pill can appear and then go once the bar's probe settles. Row height stays fixed and only the pill widths change.

Coverage: 22 states inventoried (7 bar kinds, 3 row buttons, 4 stages, 5 close paths, 3 row page states), 19 covered by tests. Not covered: choose-night and pending row variants, and the stage `open`.
