# BRIEF: ticket sheet nits 2 (P259 follow-up, website#2566 review r1)

Repo: 123constante/bachata-website. Branch: claude/ticket-sheet-nits-2 from main (main already has #2566).
Flag: `flags.eventSheetBar` (VITE_ENABLE_EVENT_SHEET_BAR), OFF in prod. Every change stays inside flag-on code.
Never run `gh api` (it waits on a permission prompt forever). Read this brief with
`git fetch origin brief/ticket-sheet-nits-2 && git show FETCH_HEAD:docs/briefs/ticket-sheet-nits-2/BRIEF.md`.
Review that asked for this: `git fetch origin claude/review-2566-r1 && git show FETCH_HEAD:docs/review/2566-r1.md`.

Size: 5 files, 150 lines. One PR, title `fix(tickets): ticket sheet nits 2 (P259)`.
No money/Stripe change. No change to the flag-off path (Back stays plain `window.history.back()`).

## Fix A (MUST): Back closes on any release
`src/modules/tickets/TicketPickerB1.tsx` `onDragEnd` (about line 378-386): today `fromBack` closes on ANY pointerup
that started on Back: upward drag, slide-away-to-cancel, right/middle button, long press.
New rule: the Back-start path closes only when ALL hold:
- `e.button === 0` (record the button at pointerdown too; ignore non-primary pointerdown entirely),
- pointer capture was taken in this gesture (without capture the native click on Back already closes),
- release is near the start: |dy| <= `SHEET_BACK_DRIFT_PX` (new export, 24) and |dx| <= 24 (track start X).
Otherwise a Back-start gesture closes only by the normal `dy > SHEET_DRAG_CLOSE_PX` rule.
`closeSheet()` / `closingRef` stay; never call `history.back()` twice.
Tests in `src/modules/tickets/__tests__/ticketPickerB1.test.tsx`: tap (0px) closes once; drift 15px down then up closes once;
drift 40px then release does NOT close; upward drag 30px does NOT close; button 2 does NOT close; 100px drag from Back closes once.
Run the new "does NOT close" tests against the unfixed code first: they must fail there.

## Fix B (MUST): Directions pill hides then shows on a night switch
`src/modules/event-page/bento/BentoPage.tsx`: `primary` state (about line 218) and the quick row `showDirections`
(about line 850). BentoPage is not keyed per night (EventPage.tsx:95); the sticky bar resets to `pending` each night,
so the pill goes shown -> hidden -> shown. Fix: keep the last resolved kind while the bar reports `pending`
(set `pending` only when nothing was resolved yet). Find the setter call (the bar's kind callback) and change it there.
Test in `src/modules/event-page/bento/__tests__/primaryKind.test.tsx` (or the existing quick-row test): resolved 'buy' then
'pending' keeps Directions shown; resolved then 'directions' hides it.

## Fix C (tests only)
- `tests/client/ticketLeadPage.matrix.test.tsx`: the "cancelled series" case uses the same fixture as "cancelled night"
  and proves nothing (buildEventPageModel.ts:81: page.isCancelled implies occurrence.isCancelled). Rename it to say it is a
  defensive check on the cancelled-night shape; add a one-line comment at the `pageModel.page.isCancelled` checks in BentoPage
  saying "defensive: page.isCancelled implies occurrence cancelled today".
- Add a directions-kind page test: quick row never contains Directions at any point (first render, pending, resolved).

## Done when
- vitest on touched test files green; tsc clean on touched files; `npm run lint` links that touch these files green.
- PR body from the template, "Verified on real data" block honest (jsdom pointer tests only; no iPhone).
- Push early; one PR; title tag `[worker-done <ticket>]` as usual.
