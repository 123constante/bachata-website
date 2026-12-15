# Inventory: event page Stripe strip (flag organiserMatchEventPage)

Show/hide rules (src/modules/organiser/p3/v2/StripeStrip.tsx):
1. Rendered only when `shell` (organiserMatchEventPage) is on: EditorV2.tsx:212 (before EventShell).
2. Hidden unless flags.organiserTicketing: StripeStrip.tsx:22.
3. Hidden unless the series sits in the viewer's home read: StripeStrip.tsx:23 (loading shows nothing).
4. Hidden unless owner (canSetUpPayouts): StripeStrip.tsx:24. Manager: no Stripe or types read (orgId undefined, enabled false) :29-30.
5. Hidden unless lifecycle live or paused: :25.
6. Hidden on the "Every <day>" tab (`every` prop from EditorV2.tsx:137): :26.
7. Hidden when allNightsCancelled(ws.dates): :27.
8. Hidden unless a type is on_sale with pricePence > 0 and the types read succeeded: :33.
9. Hidden while Stripe state is null (loading/failed) or 'connected': :32. none, started, waiting show.

States: shown (red box) / hidden. No loading or error UI by design.
Button: "Open Stripe" -> P3_TICKET_PATHS.getPaid(org.id) + withReturnTo(events/<seriesId>): :39-41.
CSS: v2/eventShell.css (.evs-stripe*), px values per brief.

GAPs: none known. Note 'none' (no Stripe row) also shows, per "state is not connected".
Coverage: 9 rules + 1 button = 10 items; 10 covered by v2/__tests__/stripeStrip.test.tsx (20 cases).
