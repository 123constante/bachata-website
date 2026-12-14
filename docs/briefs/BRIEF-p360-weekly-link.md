# Brief: "Change every <day>" on a weekly night's outside ticket link opens the link sheet
Brief-version: 2
Branch: claude/p360-weekly-link
Lane: careful. Repo 123constante/Website. One PR.
Size: 2 files, ~30 lines
Design: none (logic only: which existing handler one button calls; it reuses the existing Link to buy tickets sheet, LinkSheet)

## Goal
A weekly night that sells through an outside link: the night's price sheet (state 'link') shows "change every <day>". It calls onGoTickets and lands on the Tickets screen, which has no outside-link box, so the organiser cannot change the link (P360).

## What main lacks
- extends: the weekly 'link' state of the price sheet opens the series link sheet -- grep: price-usual-link

## Files
src/modules/organiser/p3/v2/PriceSheet.tsx
src/modules/organiser/p3/v2/__tests__/priceSheetFix.test.tsx

## What to build
1. In PriceSheet.tsx, only for state 'link' + weekly: when the SERIES has default_ticket_url set, the "change every <day>" button calls the existing onLink (NightPriceSheet's caller closes the sheet and opens LinkSheet, which saves series default_ticket_url with Undo). When the series link is empty (only this night has its own link), keep onGoTickets. NightPriceSheet knows ws.series.default_ticket_url; pass PriceSheet a small prop. One-off and every other state: unchanged. Same text and style.
2. Check by reading that both callers (NightBody.tsx, NightCard.tsx) pass onLink to a handler that really opens LinkSheet in EditorV2.tsx. If one does not, stop and report.
3. Tests: weekly + series link: press the button, onLink called, onGoTickets not; weekly + night link only: onGoTickets called.

## Do NOT touch
Anything else. No copy changes. .env*, workflows, scripts.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tsc + the edited tests pass; last commit subject ends with the [worker-done ...] marker.
