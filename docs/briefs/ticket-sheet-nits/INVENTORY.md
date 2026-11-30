# Inventory: ticket sheet nits (P259), flag `eventSheetBar`

Cited from `origin/main` d130c06 (line numbers drift after this PR's edits).

## PrimaryKind values (`src/modules/event-page/bento/primaryKind.ts`)
buy, quiet, choose-night (quiet + label "Choose a night", line 17), pending, ticket-link, directions, none = 7.
Quick row Directions pill (BentoPage `showDirections`): shown for buy, quiet, choose-night, ticket-link, none-with-url; hidden for pending (fix 1), directions (it is the big button), null (fix 1).
`none` = no directions URL, so no pill either; covered by cancelled/ended rows.

## Sheet close paths (`TicketPickerB1.tsx`, flag on)
| Stage | Backdrop | Back | Drag handle |
|---|---|---|---|
| pick | closeSheet | closeSheet | closeSheet past 80px |
| email / code / other | no-op | closeSheet (flag on) | no handle |
All three go through `closeSheet()` with `closingRef`. Flag off keeps the plain `history.back()` onClick.

## Page vs night cancelled/paused/ended (BentoPage)
- Night cancelled: `occurrence.isCancelled` (row Share only, bar kind none).
- Series cancelled: `pageModel.page.isCancelled` (buildEventPageModel.ts: effective occurrence cancelled and no other live future night). Now also checked in the row and bar directionsUrl.
- Paused: `page.isPaused` (bar only). Ended: `over`.
- Admin sets cancelled on the occurrence (admin repo, not available in this sandbox: GAP, not read).

## GAPs
1. `page.isCancelled` is derived from `occurrence.isCancelled`, so with real data it implies the occurrence flag; fix 4 is defensive and cannot be shown failing on unfixed code through the page model (the existing cancelled-night test covers the render).
2. Admin app cancellation code not inspected (repo not in session).
3. Back-tap-drift test is jsdom pointer events only; no real touch pass (orchestrator iPhone pass).
4. Paused page with flag on: row still shows Directions/Calendar (out of scope).

Coverage: 7 PrimaryKind values inventoried, 7 covered by tests (choose-night + pending added); 3 close paths x 2 stages inventoried, 4 close/race cases covered; 4 cancel/pause/ended states inventoried, 3 covered (paused is GAP 4). Total 18 inventoried, 16 covered.
