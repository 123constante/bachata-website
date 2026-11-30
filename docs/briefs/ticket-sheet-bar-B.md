# Brief B: ticket sheet over the event page + wire the row (WEBSITE, flag off)

Owner approved mockup "build this" 2026-11-30: https://claude.ai/artifact/YDwHcAx2ao3hG5wSDyZ7ix (owner picked the PRO design).
Branch: `claude/ticket-sheet-bar` (brief A already pushed there: `flags.eventSheetBar`, `primaryKind.ts`, `EventQuickActions.tsx`,
one-button bar with `onPrimaryKind`). Start from that branch head. Finish the SAME draft PR and mark it ready.

Read the brief with `git fetch origin brief/ticket-sheet-bar && git show FETCH_HEAD:docs/briefs/ticket-sheet-bar-B.md`.
NEVER run `gh api` (it sits on a permission prompt forever in this repo).

Size: 5 files, 200 lines

## Step 0: inventory first
Before any code, write `docs/briefs/ticket-sheet-bar-B/INVENTORY.md` on the branch: every field, state and option this brief touches in the current Website (bar states, row buttons, sheet stages, close paths), file:line cited, from the public event page and the admin app where relevant (ticket type states: on sale, not open yet, closed, paused, free, per-night). List GAPs. End with a coverage count (N states inventoried, N covered by tests). Then build.

## Scope
1. `src/modules/event-page/bento/BentoPage.tsx`:
   - state `primary` (PrimaryKind | null) fed by `<EventStickyActionBar onPrimaryKind={setPrimary} />`.
   - when `flags.eventSheetBar` and `state === 'ready'`: render `<EventQuickActions>` directly ABOVE `<BentoGrid ...>` (after the ended
     record / door block). Props: `directionsUrl={over || occurrence?.isCancelled ? null : buildDirectionsUrl(pageModel.location)}`,
     `showDirections={primary !== 'directions'}`, `canAddToCalendar={!over && !occurrence?.isCancelled && !!occurrence?.startsAt}`,
     `onAddToCalendar={() => setCalendarOpen(true)}`, share title/subtitle exactly as the bar gets them. Result: ended/cancelled = Share only.
   - also under the flag, on an ended/cancelled/paused night pass `directionsUrl={null}` to the bar so it has no big button (kind 'none').
   - flag OFF: nothing changes.
2. `src/modules/tickets/TicketPickerB1.tsx` (the live white ticket page). Under `flags.eventSheetBar` ONLY, the outer box becomes a sheet:
   - outer `role="dialog"` div (line ~352, `fixed inset-0 z-[65]`) keeps z-[65], role, aria-modal, aria-label, testid. Its background becomes
     a dim backdrop `rgba(10,18,14,0.55)`; inside, the white panel is `absolute inset-x-0 bottom-0`, `top: 10dvh` (fallback 10vh),
     `rounded-t-[16px]`, white, `max-w-[430px] mx-auto`, flex column (the existing inner column moves into it unchanged).
   - slide-up on open: CSS `transform: translateY(100%) -> 0`, 260ms ease-out, in the existing MOTION_CSS style tag; no animation under
     `prefers-reduced-motion: reduce`. No vaul, no new dependency.
   - a 40x5px grey grab handle at the top of the panel, visible only while `stage === 'pick'`.
   - closing: tap on the backdrop (outside the panel) calls `window.history.back()` ONLY when `stage === 'pick'`; on the email/code stages a
     backdrop tap does nothing (typed email/code must never be lost). Downward drag on the handle/nav strip of more than 80px on the pick
     stage also calls `history.back()` (pointer events, ~15 lines; below 80px it snaps back). Keep the existing pushState/popstate/scroll lock
     effect exactly as it is: every close still goes through history.back -> popstate -> onClose, so the phone Back closes the sheet, not the page.
   - keyboard: the email/code card (the `absolute inset-0` overlay, ~line 478) must stay visible above the iPhone keyboard inside the panel;
     the panel uses `dvh` units so it shrinks with the visual viewport. Do not add `sessionStorage` of email or code. Nothing new is stored.
   - flag OFF: markup byte-identical to today.
3. `src/modules/tickets/EventTicketsPage.tsx` line ~16: update the "not a sheet" comment to say the B1 page renders as a sheet when
   `flags.eventSheetBar` is on. Comment only.
4. Tests: extend `src/modules/tickets/__tests__/ticketPickerB1.test.tsx`: flag ON renders panel + backdrop; backdrop click on pick stage calls
   history.back once; backdrop click on email stage does not and the typed email is still in the field; drag > 80px on pick calls back, < 80px
   does not; handle hidden off the pick stage; flag OFF snapshot of the outer box unchanged. Extend `tests/client/ticketLeadPage.matrix.test.tsx`
   with the BentoPage row: shows Directions/Calendar/Share on an upcoming night with our tickets; hides Directions when primary is directions;
   Share only on ended and on cancelled; no row with the flag off.

## Real-data verification (CLAUDE.md "Definition of done")
Shapes from prod (2026-11-30, live series): 58 outside link only, 17 no tickets, 4 ours (1 also outside link); ticket types on sale, not open
yet, sales closed, paused, free (price 0), per-night. Each must appear in the matrix tests. Fill the PR's "Verified on real data" block; under
"Not verified" list: real iPhone keyboard pass (done by the orchestrator after the PR), real paid order with the flag on.

## Done when
`npm run test:unit`, `npm run test:e2e` (if runnable), `npm run lint` chain, `npx tsc --noEmit` all green; every CI job step that applies run
locally; pushed; PR marked ready with body from the template. Do not merge.
