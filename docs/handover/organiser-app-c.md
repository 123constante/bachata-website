# Organiser app, job C: handover

Branch `claude/organiser-app`, PR #3950. Brief: `docs/briefs/BRIEF-organiser-app-c.md` on `brief/organiser-app` (version 2).

## Done
- Brief items 1 (six fixes), 2 (walk), 3 (test runs). 17 of the new test cases failed on the code before the fixes.
- Found on the walk, and fixed: **Tickets and prices crashed on real data.** It read `ticket_types_manage_v1` as a list; it is an object without names or statuses. It now uses `useSeriesTypes`, as the Tickets screen does.
- Why nothing caught it: `npx tsc --noEmit -p .` checks NO files here (the root tsconfig only has references). Use `npx tsc --noEmit -p tsconfig.app.json` (or `npm run typecheck`). Jobs A and B reported 0 errors from the empty command. The real one had 5 errors in branch files; now 0.
- Look, from the walk: white frame and double padding gone; the bar is three words spread evenly (on every organiser screen); bell rows drawn in the page; row weights, arrows and chips; draft gaps with their second line; delete and refund questions drawn in the page; "Refund everyone"; "Cancel this night" for repeating events (opens that night's own screen); the day after, People coming is last night's.

## Open
1. Item 4, deleting the unrouted files (job B handover, open item 4): NOT done, stopped at the context limit.
2. PR body: paste the one below into #3950 (needs `gh api`, which this worker was told not to run).
3. Independent review of job C, deep: it touches the refund block (`R4NightRefund` look "app") and stop sales.
4. The Switch sheet and the toast: see "Differences left".
5. Not fixed, seen in passing: `isoToLondonInput(eventStart)` treats the stored start (London clock written as UTC) as a true instant, so in summer "Sales close: Event start" looks one hour late. Older than this branch.
6. A festival that ended yesterday does not get the "YESTERDAY" card: that card goes by the first day.

## Differences left against the drawing
- switch: opens today's "Your areas" sheet, not the drawn in-page panel; the button has no dot. Only its loading state was seen in the walk.
- draft-live, events-first-live, event-cancelled-refunded: the message shows as a line at the top or in the page, not as the dark strip at the bottom.
- event-cancelled-refunded: after a refund it says "2 orders refunded."; after a reload "Nothing left to refund." The drawing says "Refunds started."
- event-sun, event-roof, event-mine: Guest list and Raffle rows also show (event-mine: People coming and Cancel too). event-roof: See who is in also shows. The drawing leaves them out for those events only.
- events-after, switch: the event's own next date is also listed under COMING UP.
- draft-*: Put it live is grey, but a tap opens the first thing to fix.
- people, refunds: first names only; that is all the server sends.
- tickets: extra row "Orders and all ticket settings". more: extra row "Account". team: extra row "Invites and recent changes". They keep those screens reachable.
- money: the date under each name (rows are nights). money-none: a line saying what will show here.
- team-add-picked: "Find them by name" is off for Door, with the reason.
- bell: the photo row says "No photo for the next date". Rows depend on the data; Resend and other-page rows were not in the walk data.

## How it was walked
All 51 cases of cases.json in Chromium at 390x844 against the drawing, then at 320 (no sideways spill in any). Data was a browser fake with the production shapes, no match flags set. Flags on: ORGANISER_P3, TICKETING, R4, CANCEL_REFUND, DASH, TEAM_R2, EDITOR_V2, DASHBOARD_SWITCH_R4. I looked at 28 cases side by side after the look fixes; for the other 23 (mostly manager, error and empty versions of the same screens) I compared the words and sizes at 320, not a second picture. The orange border on the bell came after the last pictures.
Cases: every key in cases.json. Pictures seen after the fixes: events-day, events-two, events-first-live, events-cancelled, bell, switch, event-fri-day, event-fri-after, event-sun, event-mine, event-cancelled, event-cancelled-refund-all, event-cancelled-refunded, draft-two-left, draft-delete, draft-live, tickets, people, who-is-in, past, money, refunds, refunds-confirm-refund, refunds-confirm-decline, more, team, team-add, team-add-picked.

## Tests changed, and why
- typeSheet.dateGuard: the clock now stands before the fixture's November 2026 dates. The new rule (a start already past is not prefilled) is right to refuse them.
- slice2Home.matrix: a case added for a running festival.

## PR body, ready to paste

Organiser app: jobs A, B and C on one branch. The new bar (Events / Money / More) and its screens replace today's Home, Events, Tickets and You tabs. No feature switch: undo = revert this PR. No database change.

Wired, tap table, six situations: as listed in `docs/handover/organiser-app-b.md`. Differences left against the drawing: `docs/handover/organiser-app-c.md`.

## Verified on real data
- Shapes surveyed: production, read only. `organiser_home_v1` sends `end_date` on each date and `home_cancelled_nights` (checked in the live function, 2026-12-31). From job B, counts only: 4 events have sales; 40 paid, 2 refunded, 13 expired orders; 0 refund requests ever; 32 ticket types good for any night; the longest series has 133 nights.
- Checks run: build passes. Unit: 48892 passed, 17 failed, all in the 5 files that job B found failing on clean main (4 need the live database; integrityCouldNotRun). test:e2e 148 passed, 7 failed; test:e2e:p3 135 passed, 26 failed; the same tests fail on clean main here. Lint: the same 8 checks fail on clean main. tsc on the app config: 0 errors. Knip, dancer-area isolation, mojibake and integrity pass.
- NOT verified: signed in against live data; a real refund; the Switch sheet with its content; independent review of job C.

## Phone QA
- Sizes checked: 390x844 and 320 wide, in Chromium with faked data in production shapes.
- Walked: all 51 drawn cases opened; 28 compared picture by picture after the look fixes, the rest by their words.
- Not verified: a real phone; Safari; the differences listed in the handover.
