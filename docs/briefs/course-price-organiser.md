# Brief: Course booking 3/3: the organiser's "Price and joining" screen
Brief-version: 2
Branch: claude/course-price-organiser
Lane: careful, Opus. Repo 123constante/Website. One PR.
Size: 12 files, 750 lines
Design: branch claude/course-booking-draw, folder prototype/course-booking (owner said "build this" on it; frozen). Exact files, not a description: copy them. `data.ts` cases named org* are the states to match.

## Goal
An organiser types a course price, a one-class price and the late joining rule, saves, and the public page shows them.

## What main lacks
- the organiser editor has no price or late-join screen for a course -- grep: CoursePricePage

## Server contract (applied and live on prod; do not write SQL)
- `series.upsert` owner keys now include `late_join`: null, `{"rule":"no"}`, `{"rule":"upto","up_to":1..200}`, `{"rule":"any"}`. Refused for a non-course.
- An entry of `default_passes` may carry `kind` `"course"` or `"one_class"`: at most one of each, `one_class` FIRST in the list, price a JSON number 0..999 with at most 2 decimals. Other entries are judged as before.
- The workspace read (admin_event_workspace_p5) returns the whole series row, so it has `late_join` and `passes`; the client maps fields by hand in shared/seriesModel.ts.
- Public side is merged: `src/modules/event-page/bento/blocks/courseBooking.ts` and `CourseBookingFacts.tsx`. Import them, do not copy them.

## Files
- src/modules/organiser/p3/v2/CoursePricePage.tsx (new)
- src/modules/organiser/p3/v2/coursePrice.css (new)
- src/modules/organiser/p3/v2/coursePriceModel.ts (new)
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/shared/seriesCommands.ts
- src/modules/organiser/shared/seriesModel.ts
- src/modules/organiser/shared/selfServeErrors.ts
- src/modules/organiser/events/seriesExtras.ts

## What to build
1. Move `views/CoursePricePage.tsx` and `views/coursePrice.css` into the app unchanged (import paths and small additions only, no rewrite). Apply the `coursePrice` prop diff of `views/EveryBody.tsx`.
2. coursePriceModel.ts (pure, tested): from the workspace to the page's props and back. What the drawing fakes in `fake/Organiser.tsx` and `data.ts` comes from real data: class dates of the current run (cancelled ones left out, same count as the public page), next class, booking link, drop-in (`signup_rule`), locked (`ownerPassesFromStored` returns null).
3. For a course, the Price box on the edit screen shows `priceBoxWords` and opens the new full page. A course that has our own ticket types keeps today's Tickets screen. Non-courses: no change at all.
4. Save is ONE `series.upsert` through the editor's existing save path: `default_passes` plus `late_join`. One-class entry first, each typed price as a number with its `kind`, keep the ids of existing entries, keep entries that have no kind. An emptied price removes that entry (never a kind entry with null price). Drop-in course: the late question is hidden, so send `late_join` null.
5. `kind` must survive every other writer of the list: add it to both OWNER_PASS_KEYS, OwnerPass, `ownerPassesFromStored`, `priceRows`/`toPass`, the door price edit (TicketsV2 edits entry 0) and a date's own price (AddDateForm). Read-only check of the last two; edit them only if `kind` would be lost or the server would refuse.
6. Typed values are a draft per series that survives close and reload; cleared after a successful save. Storage failure must not break the screen. A failed save keeps everything typed and says so. Server refusal of a price or late rule reads as a plain message.
7. The "change link" tap opens the editor's existing link sheet, visible above this page; closing it returns here with the typed values kept.
8. Also fix (P782 item 2): in EditorV2 the 8 second bring-back message covers the Undo toast. Both must be readable and tappable.
9. Tests: model round trip (both directions, empty, 0, bad, locked, drop-in, upto beyond class count), the save payload, and that a non-course editor is unchanged.

## Prototype checklist
- [ ] Edit screen: Price box shows the two lines ("£X course · £Y one class", "Booked on your link" / "Booked with you", or "Add the price")
- [ ] Full page (never a bottom sheet): two price fields, late joining choices with "up to class N" list
- [ ] Preview of their page updates while typing
- [ ] Bad price message; save failure message; locked (team-set) state
- [ ] Drop-in course: no late question
- [ ] Save button in the bottom bar; "Not saved yet"; "Saved. Your page shows it now."
- [ ] Back returns to the edit screen

End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Do NOT touch
workflows (.github/**), .env*, src/modules/event-page/** (import only), prototype/**, SQL.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the editor's existing sign-in gate; nothing typed is lost.
- No signal: save fails with a plain retry message and the typed values stay.
- Reload or Back: the draft comes back; Back returns to the edit screen.
- Second save: same result, no duplicate price entries; the button is disabled while saving; a stale version is refused by the existing save path.
- Account type: only the series organiser or manager reaches the editor, and the server checks the same.
- Off or not loaded: the page is not opened until the series is loaded; never a guessed "£0" or late rule.

## Done when
One push; PR body lists the checks run and what was NOT verified; tests and typecheck green; 390x844 and 320 wide screenshots of each org* case compared with the drawing; nothing spills sideways at 320; last commit subject ends with the [worker-done ...] marker.
