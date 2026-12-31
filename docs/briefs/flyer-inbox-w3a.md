# Brief: Flyer inbox: open a card, pick the event, save art and changes
Brief-version: 2
Branch: feat/flyer-inbox-w3a
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Base: main.
Size: 10 files, 1400 lines
Design: branch feat/flyer-inbox-draw (ac7fe4a97), prototype/flyer-inbox/screens/flyer-inbox/Card.tsx (owner said "build this")

## Goal
An admin taps a card in the flyer inbox, sees the whole flyer and what was read, says which event it is when asked, ticks what to use, and saves. Today a card has no tap action at all.

## What main lacks
- No save from a card -- grep: flyer_inbox_apply_v1(

## Files
- src/modules/organiser/flyer-inbox/Card.tsx (new)
- src/modules/organiser/flyer-inbox/CardPage.tsx (new)
- src/modules/organiser/flyer-inbox/cardData.ts (new)
- src/modules/organiser/flyer-inbox/changePlan.ts (new)
- src/modules/organiser/flyer-inbox/applyCard.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/changePlan.test.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/applyCard.test.ts (new)
- src/modules/organiser/flyer-inbox/Inbox.tsx
- src/modules/organiser/flyer-inbox/InboxPage.tsx
- src/modules/organiser/flyer-inbox/parts.tsx

## What to build
1. Card.tsx: copy the drawn file as it is (same classes, sizes, words). Change only imports, real data, and the owner's changes below. A row in Inbox.tsx opens it at /account/flyer-inbox?card=<id> (Back returns to the list). Bin and Try again keep working and never open the card.
2. In this job: the art card, the changes card (time, venue, words, name; one date or every week) and "Which event is it?" choosing an EXISTING event. Dates, guests, new event, cancelled, moved and pause come later: those rows stay not tappable, and inside the picker "New event" is not offered yet. Do not show a dead button.
3. Owner changes to the drawing (2026-12-31): show the WHOLE flyer picture, no cropped strips. The card shows NO price and saves NO price (no passes, no default_passes). No "Email nobody" / "no email" buttons: people with a place are always emailed.
4. Save only through flyer_inbox_apply_v1(p_card_id, p_expected_version, p_items, p_programmes) (p_programmes empty here). p_items are the command envelopes from src/modules/organiser/shared/seriesCommands.ts (import only): occurrence.set_time; occurrence.set_override (venue_id+city_id, cover_image_url, description, title); series.upsert default_* (and set_program for weekly times). Venue check as p3/data/venueChange.ts, including acknowledge of venue_has_people. Art upload: uploadEventPicture (events/media.ts). Read the server: admin repo supabase/migrations/20270328100945_flyer_inbox_apply_v1.sql (refusals not_found, stale_version, not_ready, not_read, bad_items, stale_programme, paid_tickets with dates; replay true = already saved) and 20270328100933_flyer_inbox_cards_v1.sql (flyer_inbox_save_v1, how a picked event is kept).
5. Old values: flyer_inbox_match_v1 has names, venue, dates, own cover, but no description, versions or venue id. Read those per matched date before showing old vs new, and send the version you showed. Old value is always shown beside the new one; only ticked rows are saved.
6. A time change for every week that the card cannot do safely offers "open the event" (the editor link), as drawn.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/organiser/p3/**, shared/** and events/** (import only), supabase/**, workflows, scripts/**, .env*, any file not listed under Files. If routing needs another file, stop and report.

## What can go wrong (test each one)
Double tap on Save; card already saved on another phone; event changed since the card was read; venue has booked people; date with paid tickets; art upload succeeds but save fails; card with read = null; event no longer exists; flyer date passed; several events in one flyer; picture link expired.

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: sign-in prompt, returns to the same card.
- No signal: ticks and picked event kept, says so, Save works on reconnect.
- Reload or Back: same card; a done card says it is saved, never saves twice.
- Second save: replay answers ok, no second write.
- Account type: admin only; anyone else sees "No access".
- Off or not loaded: loading and error use the standard state card with Retry.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), 390x844 and 320 wide; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.

## Prototype checklist
- [ ] Art card
- [ ] Changes card: old and new, tick rows, this date / every week
- [ ] "Which event is it?" picker
End with a tap table (button | destination | prototype/OLD); any OLD row = not done.
