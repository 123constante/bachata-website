# INVENTORY: one-button bar + quick row (brief A)

Flag `eventSheetBar` (src/lib/featureFlags.ts), off everywhere. Bar states come from `primaryKind` (bento/primaryKind.ts), derived in `src/modules/event-page/bento/EventStickyActionBar.tsx` line 171.

| # | State | Kind | Flag OFF (today) | Flag ON | Test |
|---|---|---|---|---|---|
| 1 | Our tickets on sale (incl. free, per-night open) | buy | yellow Buy + Directions + Calendar + Share | Buy only | primaryKind.test: buy |
| 2 | Per-night ticket, no night chosen | choose-night | enabled "Choose a night" + icons | that button only | primaryKind.test (kind row) |
| 3 | Sold out / closed / not yet open / paused | quiet | disabled quiet button + "Tickets elsewhere" link (when link) | same, no icons | primaryKind.test: quiet |
| 4 | Probe not answered yet | pending | placeholder box + icons | placeholder only | primaryKind.test (kind row) |
| 5 | Organiser link only | ticket-link | Get Tickets + icons | Get Tickets only | primaryKind.test: ticket-link |
| 6 | No tickets, has map | directions | gold Get directions + icons | gold Get directions only | primaryKind.test: directions |
| 7 | Nothing at all | none | bar with icons only | no bar element (footer padding goes) | primaryKind.test: none |

Quick row (EventQuickActions.tsx, not wired here): Directions hidden when showDirections false or no URL; Calendar hidden when canAddToCalendar false; Share always; lone Share at max 50% width. Tested: 5 prop shapes.

Close paths / sheet stages: none in brief A (sheet is brief B).

## GAPs
- GAP: states 2 and 4 are covered by the primaryKind table but not rendered per-state in the bar test (existing ticketLead.matrix covers their flag-off markup).
- GAP: paused is not a separate probe state; it reads as quiet via the probe.
- GAP: BentoPage wiring (hide small Directions on onPrimaryKind) is brief B.

Coverage: 7 states inventoried, 7 covered by primaryKind table, 5 rendered in the bar test.
