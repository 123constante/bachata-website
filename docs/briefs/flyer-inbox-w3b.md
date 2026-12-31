# Brief: Flyer inbox card: guests, one date and many dates
Brief-version: 2
Branch: feat/flyer-inbox-w3b
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Base: main.
Size: 13 files, 1500 lines
Design: branch feat/flyer-inbox-draw (ac7fe4a97), prototype/flyer-inbox/screens/flyer-inbox/ (Card.tsx: ChangedCard guest row and DatesCard; NewSituations.tsx: the "two people have this name" picker; data.ts for the words). Owner said "build this".

## Goal
An admin can save the guest a flyer names, on one date or on many dates, and it shows on the public event page. Today the card ignores every name on a flyer.

## What main lacks
- No guest save from a card -- grep: p_programmes: [{

## Files
- src/modules/organiser/flyer-inbox/guestPlan.ts (new)
- src/modules/organiser/flyer-inbox/DatesCard.tsx (new)
- src/modules/organiser/flyer-inbox/__tests__/guestPlan.test.ts (new)
- src/modules/organiser/flyer-inbox/Card.tsx
- src/modules/organiser/flyer-inbox/CardPage.tsx
- src/modules/organiser/flyer-inbox/cardData.ts
- src/modules/organiser/flyer-inbox/changePlan.ts
- src/modules/organiser/flyer-inbox/applyCard.ts
- src/modules/organiser/flyer-inbox/inboxApi.ts
- src/modules/organiser/flyer-inbox/parts.tsx
- src/modules/organiser/flyer-inbox/__tests__/applyCard.test.ts
- src/modules/organiser/flyer-inbox/__tests__/changePlan.test.ts
- src/modules/organiser/flyer-inbox/__tests__/inboxModel.test.ts

## Facts already checked (2026-12-31, origin/main)
- The read holds `people: {name, role}[]` (event-wide) and `date_guests: {date, names[]}[]`. inboxApi.ts keeps only the guest dates today; keep the names too. `role` is free text.
- Save through flyer_inbox_apply_v1's p_programmes (at most 100), each `{occurrence_id, expected_version, sessions}`; admin repo supabase/migrations/20270328100945_flyer_inbox_apply_v1.sql (refusals bad_programmes, stale_programme with dates; a raised error carries DETAIL programme_item:<n>). Commands in p_items and a programme for the same date in one apply are allowed: send the version read before the apply.
- Build `sessions` with the existing helpers, import only: fetchOccurrenceProgramme (shared/selfServeApi.ts) -> toDraft, addPerson, buildPayload (shared/programmeModel.ts). Send the complete programme. Stop on `editable: false` and use NOT_EDITABLE_COPY. Error words: programmeErrorCopy. After success invalidate caches as useDateSend does (p3/data/sessions.ts).
- A date's OWN people (the guests of that date) are `people_added` on rows of event_occurrence_session_override_p5 (occurrence_id), plus people on date-only added sessions (event_occurrence_added_session_people_p5). Admins can select the first directly (RLS is_admin); check the second. Weekly people are not in either. Never guess who is a guest from names or counts.
- Nothing else marks a guest: a guest is a person added to that date only.
- Person search: searchPeople(query, role) (shared/selfServeApi.ts, 2 characters or more). Add by name: useAddPerson (p3/v2/addPerson.ts, admin_add_named_person_v1; role teaching or djing; status same_name lists matches; request id = the new person id, so keep it stable per card and name for retries).

## What to build
1. Names to people, once per card: one search hit whose name equals the flyer name (ignoring case and accents) and holds the role = picked. Two or more = none picked, the drawn picker with "Add a new person, By name". None = "Add a new person" only; nothing is created until Save. Role: "DJ" in the read role = djing; "teach" or "instructor" = teaching; anything else: take the role of the one matching profile, else the admin picks DJ or Teacher. Never guess.
2. One-date changed card: the drawn "People and guest" row (now vs flyer), unticked unless the date has no guest of its own. Flyer names already on that date are not a change.
3. A flyer with guests for two or more dates: DatesCard, copied as drawn: empty dates ticked; "would be replaced" unticked (ticking removes that date's own guest of the same role and adds the flyer's); "Nothing to do" rows (already right, date passed, cancelled, not on the calendar). Heading numbers are the real counts. This card saves the guest only. Today such a card says "later"; it must open. "Which event is it?" works for it as for other cards.
4. Which session: a DJ goes to the date's first party session, a teacher to its first class or masterclass. No such session = the date is listed under "Nothing to do" and says so.
5. "Everything on the flyer matches the calendar" must stay hidden whenever a flyer name has not been compared with the date.
6. No email and no price for guests. Saved message names the number of dates and the event.
7. Two small fixes in the same files: after saving a change to every date of a series that is not weekly, the message must not say "every week" (CardPage.tsx, `where`; use the same weekly test the card uses); a card with a date note (date not on the calendar, cancelled or passed) must not also say "Nothing differs".

Out of scope, later jobs: "Add <date> with this picture", new event, cancelled, moved, pause.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/organiser/p3/**, shared/** and events/** (import only), supabase/**, workflows, scripts/**, .env*, any file not listed under Files. If something needs another file or a database change, stop and report.

## What can go wrong (test each one)
Double tap on Save; card saved on another phone; a date's programme changed since it was read (stale_programme); person added by name but the apply fails (retry must not make a second person); same_name answer; search fails; guest already on the date; date cancelled or passed between read and save; date with no party or class session; weekly series edit afterwards must still reach the date (only the guest is added to it); 31 dates on one flyer; a time change and a guest on the same date in one save.

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: sign-in prompt, returns to the same card.
- No signal: ticks and picked people kept, says so, Save works on reconnect.
- Reload or Back: same card with ticks and picks; a done card says it is saved.
- Second save: replay answers ok, no second write, no second person.
- Account type: admin only; anyone else sees "No access".
- Off or not loaded: standard loading and error state with Retry.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), 390x844 and 320 wide; typecheck and the flyer-inbox tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Do not merge, approve or label.

## Prototype checklist
- [ ] Guest row on the changed card
- [ ] Many dates card
- [ ] Same-name picker
End with a tap table (button | destination | prototype/OLD); any OLD row = not done.
