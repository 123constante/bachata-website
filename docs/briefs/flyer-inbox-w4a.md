# Brief: Flyer inbox card: cancelled and moved
Brief-version: 2
Branch: feat/flyer-inbox-w4a
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Base: main.
Size: 14 files, 900 lines
Design: branch feat/flyer-inbox-draw (ac7fe4a97), prototype/flyer-inbox/screens/flyer-inbox/ (the CancelMoveCard part, the "words" situation and the drawn data words). Owner said "build this".

## Goal
An admin can cancel or move a date from a flyer that says so, the calendar and public page show it, and the people with a place are emailed. Today such a card only says "cannot be saved from here yet".

## What main lacks
- No cancel or move save from a card -- grep: cancelCommand( under src/modules/organiser/flyer-inbox

## Files
- src/modules/organiser/flyer-inbox/cancelPlan.ts (new)
- src/modules/organiser/flyer-inbox/soldRead.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/cancelPlan.test.ts (new)
- src/modules/organiser/flyer-inbox/NewSituations.tsx (new: only the "words only" situation in this job)
- src/modules/organiser/flyer-inbox/Card.tsx
- src/modules/organiser/flyer-inbox/CardPage.tsx
- src/modules/organiser/flyer-inbox/applyCard.ts
- src/modules/organiser/flyer-inbox/cardData.ts
- src/modules/organiser/flyer-inbox/inboxApi.ts
- src/modules/organiser/flyer-inbox/parts.tsx
- src/modules/organiser/flyer-inbox/__tests__/applyCard.test.ts
- src/modules/organiser/flyer-inbox/__tests__/changePlan.test.ts
- src/modules/organiser/flyer-inbox/__tests__/inboxModel.test.ts
- src/integrations/supabase/types.ts (add the one function by hand; do not regenerate)

## Facts already checked (2026-12-31, origin/main)
- Read: kinds `cancelled` and `moved`; `dates` holds the cancelled date(s); `moved_from`/`moved_to` for a move. inboxApi already parses movedFrom/movedTo and marks these rows red. cardData `isLater` sends them to the "later" stage; keep "pause" there.
- Commands, import only from the shared series commands module: cancelCommand("Other") on the date (weekly or many-date event); cancelOneOffCommand("Other") on the series for a one-off; moveDateCommand(toDate, true) (true = the card already said how many are emailed). Find how the editor decides one-off and use the same test.
- They go through flyer_inbox_apply_v1's p_items like the existing commands (applyCard), all or nothing with the card's done mark. The server refuses a cancel or move on a date with paid tickets.
- Counts: new admin-only RPC `flyer_inbox_date_people_v1(p_occurrence_id uuid) returns jsonb {sold, cancel_emails, move_emails}`. It is being built in the admin repo and is applied to prod BEFORE this PR merges; it may not exist while you work, so test with mocks. If a CI check is red only because the function is not applied yet, say so in the PR body.
- `sold` = tickets that block the save. `cancel_emails` / `move_emails` = people who really get an email. People who only tapped "going" get none.
- Emails are sent by the server on its own. The card sends nothing.

## What to build
1. Cancelled card and Moved card, copied as drawn, with these owner changes (2026-12-30): there is NO email choice, no "Email nobody", no "no email" button. People with a place are always emailed. With N > 0 the card says "N people have a place on <date>. We email them." and the red button ends " and email N people" (1 = "person"). With N = 0 no email box and no such ending.
2. sold > 0: the drawn "tickets are sold" box with the link to open the event; no red button. N and sold come from the RPC, never from another count.
3. Counts not loaded or failed: no red button; say so, with Retry. Never treat a failed read as 0. Re-read them when the event or date is changed.
4. "It is not cancelled" / "Do not move it": closes the card as the drawn button does (bin), calendar unchanged.
5. Words only (no picture): the drawn "words" situation, same two changes: red button "Cancel <date> and email N people", no second red-less cancel button. Words only with no event match: the existing "Which event is it?" flow.
6. Date not on the calendar, already cancelled, or passed: no button, say which. Move to a date that already has this event: no button, say so. No moved_to on the flyer: no move button, link to open the event.
7. Several cancelled dates on one flyer: one date at a time is enough only if the drawing shows it; otherwise list them and link to the event. Never cancel more than the date the button names.
8. Saved message as drawn, with the real counts. After success invalidate public caches as the other saves do.

Out of scope, later jobs: pause ("Off until"), "Add <date> with this picture", two pictures, several events, new event.

## Do NOT touch
the calendar, the shared dialog component, the p3, shared and events folders (import only), the database folder, workflows, scripts/**, .env*, any file not listed under Files. If something needs another file or a database change, stop and report.

## What can go wrong (test each one)
Double tap on the red button; card saved on another phone; date changed or cancelled by someone else between read and save; ticket sold between the count and the save (server refuses: show it plainly, no retry loop); one-off cancel sent as a date cancel or the reverse; move onto a taken date; move across the clocks change; date passed while the card was open; counts read fails; event picked by hand changes the date being cancelled.

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: sign-in prompt, returns to the same card.
- No signal: the card stays, says so, nothing is sent; works on reconnect.
- Reload or Back: same card; a done card says it is saved.
- Second save: replay answers ok, no second write, no second email.
- Account type: admin only; anyone else sees "No access".
- Off or not loaded: standard loading and error state with Retry.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), 390x844 and 320 wide; typecheck and the flyer-inbox tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Do not merge, approve or label.

## Prototype checklist
- [ ] Cancelled card
- [ ] Moved card
- [ ] Cancelled, tickets sold
- [ ] Words only
End with a tap table (button | destination | prototype/OLD); any OLD row = not done.
