# Brief: Flyer inbox card: pause and add a date
Brief-version: 2
Branch: feat/flyer-inbox-w4b
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Base: main.
Size: 15 files, 900 lines
Design: branch feat/flyer-inbox-draw (ac7fe4a97), the drawn NewSituations screen under the flyer-inbox prototype folder (the "off" and "adddate" parts) and its data file. Owner said "build this". Copy the drawn markup exactly.

## Goal
An admin can pause an event from an "Off until ..." flyer, and add a missing date with the flyer as its picture. Also fix two guest-save bugs and one cancel-card nit.

## What main lacks
- No pause save from a card -- grep: lifecycleCommand( in the flyer-inbox module
- No add-date save from a card -- grep: sendAddDate( in the flyer-inbox module

## Files
- src/modules/organiser/flyer-inbox/pausePlan.ts (new)
- src/modules/organiser/flyer-inbox/addDatePlan.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/pausePlan.test.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/addDatePlan.test.ts (new)
- src/modules/organiser/flyer-inbox/NewSituations.tsx
- src/modules/organiser/flyer-inbox/Card.tsx
- src/modules/organiser/flyer-inbox/CardPage.tsx
- src/modules/organiser/flyer-inbox/applyCard.ts
- src/modules/organiser/flyer-inbox/cardData.ts
- src/modules/organiser/flyer-inbox/inboxApi.ts
- src/modules/organiser/flyer-inbox/guestPlan.ts
- src/modules/organiser/flyer-inbox/cancelPlan.ts
- src/modules/organiser/flyer-inbox/__tests__/applyCard.test.ts
- src/modules/organiser/flyer-inbox/__tests__/guestPlan.test.ts
- src/modules/organiser/flyer-inbox/__tests__/cancelPlan.test.ts

## Facts already checked (2026-12-31, origin/main)
- The reader returns `pause_until` per event: the date a regular event is BACK on; the event keeps its normal kind (weekly etc.). inboxApi does not parse it yet. Kinds matching /^pause/ go to the "later" stage in cardData (`isLater`).
- Pause save: `lifecycleCommand('paused', { backOn })` on the series, sent through flyer_inbox_apply_v1's p_items (event_command_batch_p5). Server refuses `pause_blocked_by_bookings <dates>`; back_on must be after today and at most 365 days ahead. A pause emails nobody.
- Add-date save: `addDateRequest` + `sendAddDate` in the shared add-date module (import only). RPC owner_add_date_v1 adds the date and applies `override: { cover_image_url }` in ONE transaction. Read its latest migration (in the admin repo) or the types to confirm an admin may call it on any event; if not, stop and report. `addDateProblem` gives the refusal wording.
- flyer_inbox_apply_v1 with p_items [] and p_programmes [] only marks the card done. So add-date is: upload picture, sendAddDate, then close the card with an empty apply. Use an idempotency key that is the same on every retry of this card and date (so a retry never adds twice and, if the close failed, Save again only closes the card). A new date id cannot be referenced inside one batch.
- Upload and invalidate public caches as the other saves do.

## What to build
1. Off card, as drawn: title "Off until <month>", event and venue, "These nights would be off" listing the coming, not-cancelled dates before the back-on date and "Back on <date>." Red button "Pause until <date>", second button "It is not off" (bins the card). Also the inbox row for such a card. Back-on date = `pause_until`. If no coming date falls before it, still offer the pause and say so plainly. Event already paused, ended, not recurring (one-off, festival, course), back-on date passed or more than 365 days ahead: no red button, say which, link to open the event. Words-only flyers get the same card.
2. Pause refused for bookings: show the dates the server names, plainly; keep the card; no retry loop.
3. Add-date card, as drawn: when a picture flyer that is not recurring names ONE coming date that is not on the calendar at all (not even cancelled) for a matched event that may take another date. Title "A date you do not have", "<day> is not on the calendar", what the calendar does have, button "Add <day> with this picture", "Not this event?" (the existing picker). Only the picture is saved; no price, time or venue. One-off, festival, course or ended event: keep today's card. Show the drawn "A newer flyer for this event arrived after this one." line only when a newer open card for the same event really exists; if the data to know that is not already loaded, leave the line out and say so in the PR body.
4. Bug P929 (review 3955-r2 on branch claude/review-3955-r2, finding 2): answering DJ or Teacher must not untick a ticked date when the answer leaves nobody to replace.
5. Bug P930 (review 3955-r1 on branch claude/review-3955-r1, finding 1): replacing a date's own guest must replace only on the session(s) the new guest joins, so no other session is left without its teacher.
6. Nit: on the cancel card, a one-off that has already started or is paused still shows the red button. Use the same rule as the p3 cancel model: no button, say why.

## Do NOT touch
the calendar, the shared dialog component, the p3, shared and events folders (import only), the database folder, workflows, scripts/**, .env*, any file not listed under Files. If something needs another file or a database change, stop and report.

## What can go wrong (test each one)
Double tap; card saved on another phone; date added by someone else between read and save (server says date_taken: say so, offer to open the event, never overwrite its picture); add succeeds but closing the card fails; upload succeeds but add is refused; date cap refusals (30 upcoming, 10 extra, past 12 months); pause while bookings exist; event paused by someone else meanwhile (version conflict); date or back-on date passes while the card is open; London clock change week; event picked by hand changes which dates are listed.

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: sign-in prompt, returns to the same card.
- No signal: the card stays, says so, nothing is sent; works on reconnect.
- Reload or Back: same card; a done card says it is saved.
- Second save: replay answers ok, no second write, no second date.
- Account type: admin only; anyone else sees "No access".
- Off or not loaded: standard loading and error state with Retry.

## Done when
Before the PR says done, trace both saves to the live page code: what the public event page reads for a paused event and for a new date's cover; write the trace in the PR body. One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), 390x844 and 320 wide; typecheck and the flyer-inbox tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Do not merge, approve or label.

## Prototype checklist
- [ ] Off until
- [ ] Add a date
End with a tap table (button | destination | prototype/OLD); any OLD row = not done.
