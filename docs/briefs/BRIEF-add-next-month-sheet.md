# BRIEF: Add next month, Website slice B (the organiser's "Add next month" sheet on All dates)

Brief-version: 2
Size: 6 files, about 450 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/add-next-month-sheet, one PR. Push and report. Never merge or approve.
No switch (owner click 2026-12-17: ships without a flag, undo = revert the PR). Server side is live on prod: owner_add_next_block_v1(p_envelope jsonb, p_first_date date, p_count int, p_skip jsonb default '[]'), built by admin PR #3642. Plan source: plans/FEATURE-add-next-month.md.
Design: the owner-approved prototype, FROZEN, https://claude.ai/artifact/6EDqLzGyc7zAXajEBde4d3 (cases "All classes done", "Classes still to come", "After adding", "Added while running", "Paused", "Ended copy", the seven WHILE ADDING cases). Build from the app's real parts (the `p3-` classes, Sheet, KeyRing, useSendPlan); invent no new look. Texts below are exact.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every place All dates builds its button and sheets (AllDatesScreen.tsx, DateSheet.tsx AddDateSheet, PLAN.add and its send path, `addDateWhy` in p3/model/dates.ts, `useGo`, `KeyRing`, `useSendPlan`), how the server errors reach `commandErrorMessage`, and every test that asserts the All dates footer. Paste the table in the PR body under `## Inventory`. End with `coverage: covered N of M, GAP K`.

## What to build
1. A button "Add next month" at the foot of All dates (AllDatesScreen.tsx), only when the series is a COURSE (format course). It sits where "Add a date" sits for other kinds; a course shows no "Add a date" today (check `addDateWhy`/EditorGate: courses skip the v2 editor, find which screen organisers reach and say so in the PR). Paused: no button, the line "Make the course live again to add next month." Ended or archived: no button, the line "This course has finished, so its dates can&rsquo;t change here. Ask the Bachata Calendar team." (copy the live FINISHED wording).
2. Sheet "Add next month" (new file AddMonthSheet.tsx beside DateSheet.tsx, opened from the button). Header "Add next month" + Close. Intro: "Classes repeat weekly, <time> to <end>, like this month. Pick the first date and how many. Dancers see nothing until you tap Add." (time = the course's usual start/end as the sheet's course data gives it; if none, drop the time words). Field "First class" (date, min today). Stepper "Classes" (minus, number, plus; 1 to 16; the sixteenth plus is refused with "A course can have 16 classes at most."). A preview list "Class i of n · Wednesday 6 January 2027" (year shown after 31 Dec of the current year), computed in a pure function (add to p3/model, with tests). Foot line: "Venue and teachers stay the same. New month, new sale: last month&rsquo;s tickets do not carry over. Set this month&rsquo;s tickets after adding." Button "Add 4 classes" / "Add 1 class".
3. First-date default: the day after the last class's weekday a week on, i.e. last non-cancelled class date + 7 days; if that is before today, the first matching weekday on or after today. Default count = the course's usual class count (course_total_sessions), capped 16, min 1.
4. Refusals shown in the sheet in a red note, button disabled: first date before today: "<Day> has passed. Pick today or later." More than 16: the cap line. A date that already exists (taken or removed): "<Day> already has a date." plus the link "Skip this date" (adds it to p_skip and the preview drops it); changing the first date or the count clears skips. Server errors map: date_taken / date_removed same note; invalid_transition paused/ended/archived: the paused/ended line and the button disappears after a re-read; version_conflict: "Not added. Someone else just changed this course. Your changes are kept. Check them, then tap Add again." (use the live "Start again" wording from the existing conflict note instead where the live sheet has one); offline: "Not added. No signal. Your changes are kept." with button "Try again"; signed out: "Not added. You were signed out. Your changes are kept." with button "Sign in again" (round trip must keep the typed date, count and skips); date_cap and count_over_cap: the 16 line / the cap line from DATE_WHY.cap.
5. One save: build `PLAN.addBlock(first_date, count, skip)` like PLAN.add and send with ONE idempotency key per form (KeyRing); a new key on any change of date, count or skips. Button shows "Adding&hellip;" and is disabled while sending (double tap sends once). Atomic is the server's job (owner answer: all or nothing): on any error nothing was added; after an error, re-read the course (the workspace query) before showing a conflict message so the organiser never sees a stale refusal.
6. After a success: close the sheet, filter All dates to Coming, show the note "4 classes added" (singular "1 class added") and refetch. All dates rows for a course read "Class n of N" where n counts inside the date's block (block_no from the workspace read; null = block 1) and N = the block's non-cancelled count; Done rows keep "Done". (Look at how rows get their tags in p3/data/dates.ts and dateMarks.)
7. status.ts line 70 (the "a one-off or a course cannot take new dates" copy) must stop saying a course cannot: say for a finished course "Your course has finished. Open it in Events and tap Add next month to keep the same link." and keep the old words for a one-off.
8. Regenerate src/integrations/supabase/types.ts for owner_add_next_block_v1 and block_no (the repo's gen:types way); no hand edits.
9. Repeat stays disabled for a course with a custom rule (the weekly Repeat save after a block would remove unbooked block dates). Add a test that proves the website cannot send LATER_REPEAT_SAVE for such a course (repeat.ts around 464-475).

## Tests
Table-driven: every screen x every situation of the sheet (done, mid-block, paused, ended, archived, taken, past, cap, sending, no signal, conflict, signed out, success), the preview function, the default first date (incl. a DST week and a year boundary), the courseFacts numbering with a cancelled class inside a block, double tap sends once, typed input kept after each error and after Close then re-open.

FAILURE LIST (tested): double save; offline mid-save; edited elsewhere; date taken; all dates past; cap hit; paused while the sheet is open; cancelled class in the block; ended copy; two courses in one family; zero upcoming; 16-class course; sign-in round trip with typed input.

Handover docs/handover/add-next-month-sheet.md with Verified / Not verified (you cannot walk; the lead walks it on a phone at 390x844).

## Files
- src/modules/organiser/p3/screens/AllDatesScreen.tsx
- src/modules/organiser/p3/screens/AddMonthSheet.tsx (new)
- src/modules/organiser/p3/model/ (dates.ts, status.ts, one new pure file) and src/modules/organiser/p3/data/ (plan + dates)
- src/integrations/supabase/types.ts (regenerated)
- tests, docs/handover/add-next-month-sheet.md

## What main lacks
- extends: No "Add next month" button or sheet on All dates; no PLAN.addBlock; types.ts has no owner_add_next_block_v1 or block_no; status.ts line 70 says a course cannot take new dates. -- src/modules/organiser/p3/screens/AllDatesScreen.tsx
