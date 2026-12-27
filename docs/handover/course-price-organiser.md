# Course booking 3/3: organiser price and joining screen (handover)

State: built and pushed on `claude/course-price-organiser`, PR #3802 (opened by the bot).
Next: paste the body below into PR #3802 (this session could not: `gh pr edit` is refused and the task forbids `gh api`; until then the real-data and phone-QA checks stay pending), read CI, review.

tsc run on the commit that adds this file: 0 errors in branch files.
Over the brief's cap: 15 code files and about 800 lines, of which about 330 are tests. Extra files are explained in the body.

---

Course booking 3/3: an organiser types a course price, a one-class price and the late joining rule, saves once, and the public page shows them. Brief: `docs/briefs/course-price-organiser.md` (branch `brief/course-price-organiser`). Drawing: `prototype/course-booking` on `claude/course-booking-draw`, moved in as drawn.

## What changed
- Edit screen, course only: the Price box shows "£64 course · £10 one class" / "Booked on your link", or "Add the price", and opens the new full page "Price and joining".
- Save is one `series.upsert` (`default_passes` + `late_join`) through the editor's existing save path, with Undo. One class goes first; ids and entries without a `kind` are kept. An untouched page sends nothing.
- What is typed survives Back, reload and a failed save; a retry after no signal repeats the same command, so it cannot double.
- `kind` survives the other writers of the price list.
- P782 item 2: a long message no longer covers the Undo toast; the two stack.

## Please check
- **Known gap, not fixed here.** Several screens treat the FIRST price as "the door price". For a course with only a whole-course price, "This night's price" on one date shows that course price as the door price, and changing it there changes the course price for that date. The same shared rule (`doorPriceOf` in `payMode.ts`) feeds `PriceSheet`, `AddDateForm` and `TicketsV2`. The brief allowed edits there only if `kind` was lost or the server refused, and neither happens. A course that also has a one-class price edits that one instead.
- A course that sells our tickets, or whose ticket list could not be read, keeps today's Tickets screen.
- With the new event page layout flag on there is no Price box, so a course gets a Price row there. That row is not in the drawing.

## Differences from the drawing
- Team-set prices with no course price: the empty preview box is left out.
- Fields are locked while a save runs. A draft event says "Saved", not "Your page shows it now".

## Files beyond the brief's list
- `V2Toast.tsx` (the P782 fix) and `V2Sheet.tsx` (Escape and Tab belong to the top sheet, needed for the link sheet above this page).
- Test changed on purpose: `consistency.matrix.test.tsx` bans short dates; the frozen drawing shows "Class 3 · Tue 19 Jan", so the new file is named there like four earlier drawings.

## Verified on real data
- Shapes surveyed: read-only counts on prod, 21 courses: 2 live, 16 ended, 3 archived; 3 to 30 dates; one with a cancelled class; one with two runs; signup rule empty, sign_up_first and drop_in; with and without a link; price list empty on 20 and 3 plain entries on 1; `late_join` empty on all. The server rules for prices and `late_join` were read from the live functions.
- Checks run: new tests for the model (both directions, empty, 0, bad, locked, drop-in, rule past the last class), the save command, and an unchanged weekly class; the full unit suite, about 45,000 tests in 4 shards. Failures left in this sandbox: 12 tests that call the live database (no network here) and 5 in `integrityCouldNotRun` (they pass once `NODE_PATH` is unset). The short-date test and one new test failed in that run, were fixed, and all organiser tests were run again. Typecheck, knip, dancer-area isolation, mojibake, integrity, image widths and legacy guards pass. Already red on main and unchanged here: `lint:architecture`, strict `check:images`, `check:onboarding-write-doors`, `check:p3-refusal-reasons`, `check:wallclock-brand`, `check:rpc-typing`.
- NOT verified: a real save against the live server (this session is read-only); a signed-in organiser on a preview; the preview URL (Vercel is blocked from this session); production flag values; e2e-smoke and the bundle budget, left to CI.
## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: every organiser case of the drawing side by side with the real editor on made-up data: edit screen, empty, filled in, bad price, failed save, drop-in, team-set; plus type, reload, phone Back, link sheet, save, Undo, and the two stacked toasts. Nothing spills sideways at 320; no tap target under 44px.
- Not verified: a real phone, and a real signed-in organiser account.

## Tap table
| button | destination | prototype/OLD |
|---|---|---|
| Price box, Change | Price and joining page | prototype |
| Back (page or phone) | edit screen, typed values kept | prototype |
| Late joining choices, "up to class" list | same page, preview updates | prototype |
| Add a booking link / Change the link | the editor's link sheet, above this page | prototype |
| Save | edit screen with "Saved. Your page shows it now." | prototype |
| Undo | puts the old prices and rule back | prototype |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAfJtBdWhm6DdC3cWf
