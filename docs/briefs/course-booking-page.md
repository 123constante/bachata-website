# Brief: Course booking 2/3: the public course page
Brief-version: 2
Branch: claude/course-booking-page
Lane: careful, Opus. Repo 123constante/Website. One PR.
Size: 8 files, 600 lines
Design: branch claude/course-booking-draw, folder prototype/course-booking (owner said "build this" on it; frozen). Exact files, not a description: copy them.

## Goal
A course page shows the course price, one-class price, the late joining line and the right bottom bar.

## What main lacks
- no single function decides course prices, late words and the bottom bar -- grep: courseBooking

## Contract (fixed; another worker builds the server)
- `event.late_join` from `event_view_p5`: null, `{"rule":"no"}`, `{"rule":"upto","up_to":N}`, `{"rule":"any"}`.
- Prices: entries of `event.meta_data_public.tickets` with `kind` `"course"` or `"one_class"`. Match on kind, never on name.
- Both may be absent (server not applied yet): then the page is exactly as today.

## Files
- src/modules/event-page/bento/blocks/courseBooking.ts (new)
- src/modules/event-page/bento/blocks/CourseBookingFacts.tsx (new)
- src/modules/event-page/bento/blocks/WeeksLadderBlock.tsx
- src/modules/event-page/bento/EventStickyActionBar.tsx
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/useEventPageQuery.ts

## What to build
1. Copy verbatim from the drawing: `views/courseBooking.ts`, `views/CourseBookingFacts.tsx`, `views/WeeksLadderBlock.tsx`, and the changes in `views/EventStickyActionBar.tsx` (small additions to fit current main are allowed, no rewrite).
2. Wire in BentoPage what the drawing's `fake/*.tsx` and `data.ts` `bookingView` do with made-up data, from the real data. Run count = classes of the current run, cancelled ones left out. Over, cancelled or paused date: no booking button, as today.
3. Rules that must hold: our own tickets on sale win over the typed price and bar; a date with its own booking link keeps it; a link with nothing typed keeps today's button words; drop-in course shows no late rule; finished course shows no price; no link and not drop-in says "Book with the organiser first." (fix the old "at the door" words for courses).
4. Event structured data (JSON-LD) offers the course price when there is no other price offer. No prices on cards, search, map or calendar. No switch.
5. Unit tests for courseBooking (each rule, before and after the closing class) and for the wiring from real-shaped data.

## Prototype checklist
- [ ] Price boxes: whole course with class count, one class "Pay as you go", on the classes card
- [ ] Joining strip: open and closed looks, main line and second line
- [ ] Bar: "BOOK WITH THE ORGANISER" opens the organiser's link
- [ ] Bar: "BOOK ONE CLASS" (closed course with a one-class price) opens the link
- [ ] Bar words, no tap: "Joining has closed for this course." and "Book with the organiser first."
- [ ] Nothing typed: page as today

End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Do NOT touch
workflows (.github/**), .env*, src/modules/organiser/** (another worker), prototype/**.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: page is public and shows the same facts.
- No signal: the page's existing error screen; nothing new.
- Reload or Back: Back from the outside booking link returns to the page.
- Second save: n/a because the page saves nothing.
- Account type: n/a because every visitor sees the same facts.
- Off or not loaded: nothing typed or not loaded shows nothing new, never "£0" or a guessed late rule.

## Done when
One push; PR body lists the checks run and what was NOT verified; tests green; 390x844 and 320 wide screenshots compared with the drawing; nothing spills sideways at 320; last commit subject ends with the [worker-done ...] marker.
