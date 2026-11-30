# Brief: ticket sheet review nits P259 (WEBSITE, flag stays off)

Follow-up to merged website#2561 (flag `VITE_ENABLE_EVENT_SHEET_BAR` / `flags.eventSheetBar`, OFF in prod).
Design: owner-approved mockup (no look change in this brief): https://claude.ai/artifact/YDwHcAx2ao3hG5wSDyZ7ix
Review that found these: `git fetch origin claude/review-2561-r1 && git show FETCH_HEAD:docs/review/2561-r1.md` (section "Nits").
Branch: `claude/ticket-sheet-nits` from `origin/main`. One PR, ready (not draft). Do not merge.

Read this brief with `git fetch origin brief/ticket-sheet-nits && git show FETCH_HEAD:docs/briefs/ticket-sheet-nits.md`.
NEVER run `gh api` (it sits on a permission prompt forever in this repo).

Size: 4 files, 120 lines

## Step 0: inventory first
Before any code, write `docs/briefs/ticket-sheet-nits/INVENTORY.md` on the branch: every state and option these 4 fixes touch
(PrimaryKind values, row buttons per kind, every sheet close path per stage, page vs night cancelled/paused/ended), file:line cited from
the current Website (public event page) and the admin app where it sets cancelled. List GAPs. End with a coverage count
(N states inventoried, N covered by tests). Then build.

## Rule for every fix
All changes are ONLY under `flags.eventSheetBar`. With the flag OFF the rendered DOM and behaviour are byte-identical to main
(existing flag-off tests must stay green unchanged). Payment / Stripe redirect code untouched. No new dependency, no storage.

## Scope (4 fixes)
1. Directions pill flicker (BentoPage.tsx ~218 `primary` state, ~847-851 `<EventQuickActions showDirections=...>`).
   Today `primary` starts null and the bar reports 'pending' during the probe, so the row shows Directions, then hides it once
   kind resolves to 'directions' (layout shift above the grid, also after SSR hydration).
   Fix: `showDirections={primary !== null && primary !== 'pending' && primary !== 'directions'}`. Check that a page whose kind
   resolves to buy / ticket-link / quiet / choose-night still ends up WITH the Directions pill (only appears once, no hide after show).
2. Back tap that drifts starts a drag (TicketPickerB1.tsx ~359-378, capture at `dy > 4`, close at `SHEET_DRAG_CLOSE_PX` 80).
   A tap on "Back" drifting 5-80px takes pointer capture, the click lands on the panel, Back does nothing.
   Fix: raise the capture threshold to 10px (named constant), AND in the pointer-up handler, if the drag started on the Back button
   (`[data-testid="tickets-back"]`) and ended below 80px, call the guarded close once (fix 3) so the tap is never lost.
3. Double close leaves the event page (TicketPickerB1.tsx ~376 drag, ~387 Back, ~556 backdrop).
   Two fast closes (backdrop then Back, drag then tap) call `history.back()` twice before popstate unmounts the sheet.
   Fix: one `closeSheet()` helper with a `closingRef`; first call sets it and calls `history.back()`, later calls are no-ops.
   Use it for all three sheet close paths under the flag. With the flag OFF keep today's plain Back `onClick` exactly.
   No timer reset: popstate unmounts the sheet, which clears the ref.
4. Series-cancelled page keeps Directions / Calendar (BentoPage.tsx ~849, ~851, and the bar's flag-on `directionsUrl` ~964-966).
   Today the checks use `occurrence?.isCancelled` only. Under the flag, also treat `pageModel.page.isCancelled` as cancelled there
   (quick row: Share only; bar: `directionsUrl` null so kind 'none'). Flag-off expressions unchanged.

## Tests (run each new test against unfixed main first and note that it fails)
- `src/modules/tickets/__tests__/ticketPickerB1.test.tsx`: backdrop click then Back click = `history.back` called ONCE; drag-close then
  Back = once; pointer down on Back, move 6px, up = back called once and no drag; move 3px then click = once.
- `tests/client/ticketLeadPage.matrix.test.tsx` (BentoPage row): Directions pill not rendered while primary is null or 'pending';
  rendered for buy/ticket-link; series-cancelled (page.isCancelled true, occurrence not cancelled) = Share only and bar has no big button;
  flag off unchanged.
- `src/modules/event-page/bento/__tests__/primaryKind.test.tsx`: add the missing choose-night and pending rows for the flag-on bar.

## Real-data verification (CLAUDE.md "Definition of done")
Prod shapes (2026-11-30 live series): 58 outside link only, 17 no tickets, 4 ours (1 also outside link); series cancelled vs one night
cancelled both exist as shapes. Fill the PR's "Verified on real data" block from the template; "Not verified": real iPhone pass
(orchestrator does it before release).

## Done when
`npm run test:unit`, `npm run lint` chain, `npx tsc --noEmit` green; every CI job step that applies run locally; pushed;
PR ready with body from the template, title `fix(tickets): ticket sheet review nits (P259)`. Do not merge.
