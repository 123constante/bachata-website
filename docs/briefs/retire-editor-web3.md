Brief-version: 2
Branch: claude/retire-editor-web3
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 10 files, 1100 lines
Design: the frozen drawing on this branch (41cebee5e), folder prototype/retire-old-editor. Real app parts, made-up data. The build matches it exactly.

# Website 3: more classes on a course (C), book first or just turn up (D), from this date on (E)

Organisers and admins add classes after a course's last one, choose whether dancers book first, and apply a price, time or venue change from one date onwards. No feature switch; undo = revert the PR. No database change: the server part is live. Typed input is never lost on any error.

## What main lacks
- a course cannot get more classes -- grep: series.add_course_dates
- a price cannot be changed from a date on -- grep: series.set_price_forward
- no sheet asks "Which dates?" after a change -- grep: WhichDatesSheet

## Files
- src/modules/organiser/p3/v2/DatesSheet.tsx
- src/modules/organiser/p3/v2/AddClassesPage.tsx (new)
- src/modules/organiser/p3/v2/CoursePricePage.tsx
- src/modules/organiser/p3/v2/coursePriceModel.ts
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/WhichDatesSheet.tsx (new)
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/shared/seriesCommands.ts
- src/modules/organiser/p3/v2/__tests__/retireEditorDates.test.tsx (new)
- src/modules/organiser/p3/v2/__tests__/coursePricePage.test.tsx

## Drawing and spec
- Your design source is prototype/retire-old-editor/screens/ on this branch (index.tsx and cases.json give every drawn state). There is no other spec.
- First commit: copy each drawn views/ file over its live file (new ones move into p3 under the same name), unchanged. After that only add lines, or put states and data in a wrapper file. A script refuses more than 3 drawn lines removed or more than 15% added. If you cannot stay inside that, keep going and report the file, the count and why. If main changed a live file since the drawing, keep main's lines and report it.
- Add no new styling. Words exactly as drawn.
- Keep the whole prototype folder in the PR.

## Branch
- Rebase onto origin/main first, keeping the drawing commits. Push with --force-with-lease. PR #3925 is already open on this branch: update its title and body, do not open a second one. Do not merge.

## Rules C (screens/weeks)
- series.add_course_dates { dates: ['YYYY-MM-DD'], whole_course_price?: number | null, dry_run?: boolean }, sent like the other series.* commands in seriesCommands.ts. Answers { added, booked, dry_run }. Only dates after the last one. 16 a run for owner and manager, 52 for an admin; the screen's max is as drawn (16 classes in the course). The same dates again add nothing.
- Never use series.change_course_dates here: it can remove dates.
- Whole-course price: shown when the course has one; keep it or change it (0 to 999, 2 decimals).

## Rules D (screens/signup)
- The switch saves with set_series_signup_rule_v1 (find its exact arguments in the generated types). Owner, manager or admin; the server refuses a teacher who is only on the line-up: say its message plainly.
- Price save and sign-up save are two saves: if one fails, say which was saved and keep the typed values.

## Rules E (screens/forward)
- Price: series.set_price_forward { from_date, passes, dry_run? }; passes is the list occurrence.set_override takes for one date. Answers { from_date, changed_dates, kept_dates: [{ occurrence_id, occurrence_date }], later_dates_follow, dry_run }. Refusals by name: whole_course_price, festival_price, past_date, from_date_not_a_series_date, bad_prices. A course or festival with one price for all dates does not get the question.
- Time: series.set_session_forward; venue: series.apply_forward_from (learns dry_run). Both already exist and now answer kept_dates for an admin save.
- "keeps" on the sheet comes from a dry_run call. An owner's time save still replaces later own times: do not list them as kept.
- "Only this date" is today's save, unchanged. The sheet appears after a price, time or venue change on one date of a series with later dates.
- Booked count: from what the editor already reads. Dancers already booked keep the price they paid.

## Done when
- Every drawn state of your screens renders in the real app.
- Tests cover each save: success, refusal, no signal, second tap. Run the unit tests you touched, typecheck, lint and build.
- PR body lists what you wired, what you did not, and the six situations ticked.

## Six situations
- Signed out: sign in and come back; nothing is sent.
- No signal: say so, keep what was typed, Try again works.
- Reload or Back: saved draft restored, or nothing was saved and the screen says nothing false.
- Second save: buttons off while sending; no duplicate person, date, price or event.
- Account type: owner, manager and admin may save; anyone else sees the screens as today, without the new buttons.
- Off or not loaded: loading state or the screen as it is today, never blank.

## Prototype checklist
- [ ] Dates sheet: "Add more classes"
- [ ] Add classes page: count, skip a date, price, save, close
- [ ] Book-first switch on Price and joining
- [ ] "Which dates?" sheet: only this date, from this date on, save, close
- [ ] Each state in the weeks, signup and forward cases.json

End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.
