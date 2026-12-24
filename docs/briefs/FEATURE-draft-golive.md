# FEATURE: a draft can be put live (P654)
Owner: "I need a fix of all of this" / intuitive, easy, told from the start what is required, maybe jump to it.
Decided (clicks 2026-12-24): red marks where things are missing (no list); button "Put it live · N things left" jumps to the first; class start time required; passed dates of a repeating event = go live from the next coming date, without asking.

## Journeys
- J1 organiser, new event: create steps, lands on draft, red marks, fixes, Put it live.
- J2 organiser, old draft from My events ("Put it live" or the row) or Home card: opens draft, same marks.
- J3 organiser, weekly draft on the one-date view: same bar, a tap goes to the place (may switch to Every view).
- J4 organiser taps a red box: sheet opens; save clears it; Close keeps it red. Back: returns to draft, nothing lost.
- J5 organiser leaves half way (back, reload, signal lost): saved fixes stay, marks recomputed from server.
- J6 team member (owner/manager): same as J1-J5. Not a member: no editor (unchanged).
- J7 admin: same editor; same server rules.
- J8 dancer / signed out: never see a draft (unchanged); see the event after it is live.

## Data sources (read 2026-12-24)
- `series_go_live_check_v1(series)` -> `_series_go_live_check_p5` (prod, new-rules ON = start time only, no end needed). Returns ready, event_missing[code,section], profile_missing[area,fields], recommended. Codes: venue, city, upcoming_date, session, cover+no_flyer (twins), name, country, organiser, no_session_first_date, first_date_past, bad_session_times, no_payment (payment_methods or a ticket), ticket_payouts; profile_missing = dancer/organiser/teacher/DJ profile fields. Screen must give EVERY one a red place, incl. unknown codes.
- `series.restart_from {date}` (exists, no migration): draft never live + first scheduled date passed. one_off/festival (or no rule and 1 date) = MOVES all dates; repeating = DROPS past dates, date must be on the rule. Refuses: series_not_draft, series_was_live (no audit row counts as live), no_past_date, series_has_sales, date_in_past, date_too_far (>12 months), date_not_on_rule, date_taken. Owner/manager/admin.
- Editor workspace `ws` (series, dates, programme): untimed class exists in data but is not drawn today (walk bug 1).
- Prod drafts: 6 (3 repeating, 2 one-off, 1 festival); 5 first date passed; 1 untimed class; 2 no class.

## Where each code turns red
venue/city/country: Venue box. upcoming_date, first_date_past: date line. session, no_session_first_date: "Add a class or party" box. untimed/bad times: that class card ("Add a start time" / "Check the time"). cover: Flyer box. name: Name row. organiser: Organiser row. no_payment: "How dancers pay" box. ticket_payouts: "Set up payouts" box. profile: "Finish your profile" box. unknown: box above the bar with server-safe wording.
No city or country control of their own: both live in the venue sheet.

## Grid (screen x situation). Column "many over 100": n/a, one event's editor lists no long rows. Columns "past"/"cancelled" mean the event's dates.
| screen | empty (nothing filled) | one missing | many missing | past | cancelled | loading | error | no access | slow phone |
|---|---|---|---|---|---|---|---|---|---|
| Weekly, Every view | mocked | mocked | mocked | mocked | n/a: draft with all dates cancelled shows as upcoming_date (mocked there) | mocked | mocked | n/a: editor gate unchanged | mocked |
| Weekly, one-date view | mocked | mocked | mocked | mocked | mocked | mocked | mocked | n/a: gate unchanged | mocked |
| One-off | mocked | mocked | mocked | mocked | mocked | mocked | mocked | n/a: gate unchanged | mocked |
| Festival | mocked | mocked | mocked | mocked | mocked | mocked | mocked | n/a: gate unchanged | mocked |
| Publish bar | mocked | mocked | mocked | mocked | n/a: bar shows only on drafts | mocked | mocked | n/a: gate unchanged | mocked |
| Class sheet | mocked | mocked | n/a: one class | n/a: no dates in sheet | n/a: same | n/a: opens from loaded data | mocked | n/a | mocked |

## Silent decisions (my defaults)
S1 Ready: one tap on the bar puts it live (no second sheet); then a "It's live" line with Share.
S2 Repeating draft with passed dates: grey line above the button "Goes live from Tue 5 Jan"; restart_from runs inside the Put it live tap, then publish.
S3 One-off / festival with passed date: no guessing; date line red "Pick a new date".
S4 restart_from refused (was live, sales, date taken): plain message, date line red, nothing changed.
S5 Restart done but publish fails: draft stays with new dates, message says so, tap again.
S6 Checking / check failed: button grey "Checking..." / "Try again" (tap re-checks).
S7 Bar sticks above the tab bar and never covers content (bug 3).
S8 Draft wording: "Save" not "Publish change" (bug 8); "start time" not "start and end" (bug 5).
S9 My events / Home "Put it live" keeps opening the editor (marks show there).
S10 "Event was not saved" leaving a ghost draft (bug 9): reproduce; fix in this job if it is in create-save code.
S11 Create step 4 grey sentence stays; the draft page does the telling.

## Done sentences
1. A draft opens with every missing thing red where it is fixed; no list.
2. The button reads "Put it live · N things left" and N equals the red places; tapping it goes to the first.
3. An untimed class is visible on the page with "Add a start time".
4. Fixing a thing removes its red mark without reload.
5. When nothing is missing, one tap makes it live.
6. A repeating draft with passed dates goes live from the next rule date; the past dates are gone.
7. A one-off with a passed date asks for a new date and keeps everything else.
8. Typed input is never lost on any error or refusal.
9. Every server code (and an unknown one) has a red place with a working tap.
10. A second tap while saving does nothing; reload after live shows the live event.

## Before build
Named snapshot before release walk on the 5 stale drafts (dates are dropped on publish). No switch (not money/sign-in). Base origin/main at or after ce3f7fe31.

## PRO PLAN (owner click 2026-12-24 after critique; overrides lines above)
P1 One pure "what's left" function drives red marks, N and the jump. profile_missing is NOT counted or red (does not block under new rules, mig 20261209100704:215).
P2 One-off venue and class boxes save to the single date, the check reads the event (NightBody.tsx:177,208; EditorV2.tsx:102): drafts save to the event; a draft with no date still shows the boxes.
P3 Auto next date only when scheduled, not cancelled and on the rule; otherwise red "Pick a new date" (restart un-cancels the sent date; 1 prod repeating draft has no rule and no coming date).
P4 Restart + publish in one run([...]); re-check on failure. A past night with an unsold ticket type also refuses: word it truthfully.
P5 Never skipped: walk every real draft shape to live on copies. Check P537 (venue search/add, VenueFind.tsx) is on.
