Website 3 of "retire the old editor": more classes on a course (C), book first or just turn up (D), from this date on (E).
The server part is already live. No feature switch: undo is reverting this PR.

## Status: PARTIAL
Open before this is ready (details in `docs/handover/session-handover-2026-12-30-editor-web3.md`):
- **The price question cannot be reached on the live switches.** With "Ways in" on and no online tickets, "This night's price" and the Tickets chip open the Tickets screen, not the one-date door price sheet. The save behind it is built and unit-tested, but nobody can get to it yet. The way in is in `NightBody.tsx`, which is not in the brief's file list.
- The venue question is unit-tested, not yet walked in a browser.
- `/code-review` has not been run.

## Wired
- Dates list: "Add more classes" opens its own page (count, skip, price), saves with `series.add_course_dates`, then returns to the list.
- Price and joining: "Do dancers need to book first?" saves with `set_series_signup_rule_v1`. It is a second save after the price; if one fails the page says which was saved.
- "Which dates?" after a price, time or venue change on one date with later dates. "Only this date" is today's save. "Every date after it" asks the server first (dry run) which dates keep their own.

## Not wired, or different from what you may expect
- A change of time together with a name, level or teacher change is saved for that date only, without the question.
- Night prices of online tickets are a separate save and do not get the question.
- For several dates the "N people have a place" number is the fullest single date, because the editor only reads counts per date.
- After "book first" is switched on, late joining is saved as shown on screen, so an older hidden late-joining choice is replaced.
- Two files outside the list: `DateAsks.tsx` (the wrapper file the brief allows). `EveryBody.tsx` and `coursePricePage.test.tsx` needed no change.
- One existing walk changed: `eventVenueTaps.json`, case ev-v-venue-saved, has one more tap (Save on "Which dates?"), because that question now comes after a venue change. No assertion changed.
- The question says "to the new venue" when the venue was only just added, because its name is not in the venue list yet.
- Drawn files: AddClassesPage +3/-2 lines (says nothing until the booked number is known; "1 person is"), CoursePricePage +6/-2 (hides the question from people who may not change it). DatesSheet and WhichDatesSheet unchanged.

## Six situations
- [x] Signed out: nothing is saved and the page says so. There is no sign-in button on these pages.
- [x] No signal: says so, keeps what was typed, the retry is the same command
- [x] Reload or Back: price page keeps its draft; add classes starts fresh, nothing was sent
- [x] Second save: buttons off while sending, one command
- [x] Account type: owner, manager, admin only
- [x] Not loaded: the dates list shows its loading line

## Prototype checklist
- [x] Dates sheet: "Add more classes"
- [x] Add classes page: count, skip a date, price, save, close
- [x] Book-first switch on Price and joining
- [ ] "Which dates?" sheet: time done; price has no way in; venue not walked
- [ ] Each state in the weeks, signup and forward cases.json: weeks and signup done except weeks-none and weeks-loading; forward only from-time

## Verified on real data
- Shapes surveyed: production, counts only: courses by status, booking rule, whole-course price and repeat rule; gaps between course dates (144 of 7 days, 2 of 14, 1 of 21, 1 of 4); classes per run (3 to 30); weekly events by status and price list, with dates that have their own venue (34 on live events), price (0) or time (2). Nothing was written.
- Checks run: every unit test file ran (in two parts): all pass except 10 tests in `eventViewCompat`, `occurrenceProgram` and `publicEventPageLineup` contract files, which need the live database key and fail the same way on main; typecheck, knip, dancer-area isolation, mojibake, legacy tables and legacy program RPCs pass. rpc-typing, wallclock-brand, lint:architecture and check:images fail, and every file they name is one this PR does not touch.
- NOT verified: a real save against production; the build, bundle budget and smoke specs were not run here; the Vercel preview was not opened (needs owner: Vercel token).

## Phone QA
- Sizes checked: 390x844 and 320x640, real app with made-up data, nothing spills sideways on the screens walked
- Walked: add classes (list, add, change price, no signal, saving, after saving, one class, full, finished, guest teacher), book first (now, just turn up, refused), "Which dates?" for a time change with one later date kept
- Not verified: "Which dates?" for price (no way in) and venue; a real phone; the preview

## Tap table
| button | destination | prototype/OLD |
|---|---|---|
| Add more classes | Add more classes page | prototype |
| Minus, plus, Skip, Keep, Change the price | same page | prototype |
| Add N classes | saves, back to the dates list | prototype |
| Yes, book first / No, just turn up | same page, saved with Save | prototype |
| Publish change (time) | "Which dates?" | prototype |
| Publish change (venue) | "Which dates?" after today's venue check | prototype |
| This night's price, no online tickets | Tickets screen | OLD |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBmyWBJu7awEPRf5pB
