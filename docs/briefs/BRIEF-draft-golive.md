# Brief: A draft can be put live: red marks, one tap (P654)
Brief-version: 2
Branch: claude/draft-golive
Lane: careful. Repo 123constante/bachata-website. One PR.
Size: 9 files, about 400 lines
Design: frozen mockup on branch draw/draft-golive, folder prototype/draft-golive/ (spec pictures and CSS in prototype/draft-golive/spec/)

## Goal
An organiser sees every missing thing marked red where it is fixed, the button says how many are left, and one tap puts the draft live. Today the button looks ready and the server refuses.

## Read first
`git fetch origin draw/draft-golive`. Read brief files with `git show FETCH_HEAD:<path>`. Never run `gh api`.
1. docs/briefs/FEATURE-draft-golive.md: journeys, red-place table, silent decisions S1-S11, done sentences. PRO PLAN P1-P5 overrides the lines above it.
2. prototype/draft-golive/: the owner approved these screens. They are FROZEN. Do not restyle or reword them.

## What main lacks
- No single what-is-left answer for red marks and button count -- grep: whatsLeft
- Button never counts what is left -- grep: putLiveLabel
- Missing places are not marked red -- grep: LeftProvider

## Files
- src/modules/organiser/p3/v2/GoLiveBar.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/NightPlace.tsx
- src/modules/organiser/p3/v2/OneOffBody.tsx
- src/modules/organiser/p3/new/SheetSession.tsx
- src/modules/organiser/p3/v2/whatsLeft.ts (new)
- src/modules/organiser/p3/v2/leftMarks.tsx (new)
- src/modules/organiser/p3/v2/leftMarks.css (new)
Also allowed, only as far as these steps need: EveryBody.tsx, NightCard.tsx, PausedCard.tsx, src/modules/organiser/p3/r4/DraftTicketsCard.tsx, FirstDateSheet.tsx, AboutSheet.tsx, copy.ts, copySession.ts, EventShell.tsx, and test files.

## What to build
1. Move each of the screen files from prototype/draft-golive/ into its app folder as it is (vite.config.ts there lists the folders). Small additions only. A rewrite is refused. Do not commit the prototype folder to the PR.
2. whatsLeft.ts goes in as it is. profile_missing is never counted or marked.
3. The mockup bar sends only the live command. Add the passed-date case: when autoFrom is set, send restartFromCommand(autoFrom) and lifecycleCommand('live') in ONE run([...]). Pick autoFrom only from a scheduled, on-rule, not cancelled date. Otherwise the date is red "Pick a new date" and its tap opens the existing FirstDateSheet.
4. Refusals of restart_from (series_not_draft, series_was_live, no_past_date, series_has_sales, date_in_past, date_too_far, date_not_on_rule, date_taken) show in plain words. A past night with an unsold ticket type also refuses; word it truthfully. After any failure, re-check.
5. One-off drafts: venue and class boxes must save to what the go-live check reads (the event, not only the single date; see NightBody.tsx venue/session saves and the isDraftEvent branch in EditorV2.tsx). A draft with no date still shows the boxes.
6. Every server code, and an unknown one, has a red place with a working tap. A tap on a place not on this screen still opens its sheet. A draft with no class on the Every tab works too: EveryBody.tsx also renders the bar.
7. Keep every export other files import from GoLiveBar (isDraftEvent, DRAFT_PILL, DraftNote, goLiveFixParam, PUT_LIVE and others) or update the importer. Update or replace the old tests that describe the old bar.
8. A draft says "Save", never "Publish change". Wording asks for a start time only, never "start and end".
9. The bar must not cover page content: the last item must scroll clear of it. EventShell's .evs-foot is hidden on drafts.
10. If an empty draft row is created while the screen says the event was not saved, and that code is inside the files above, fix it. If not, report it in the PR body and change nothing.
11. Tests (vitest): whatsLeft table for every code plus unknown; the one-run restart+publish; a second tap does nothing; a refusal keeps typed input. Run the new tests against main's code first.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any other file not named above.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because the editor is behind the existing sign-in gate, unchanged.
- No signal: the bar says "Could not check what is left. Try again." and a tap re-checks; a failed publish shows the error and keeps the draft and typed input.
- Reload or Back: saved fixes stay and marks are worked out again from the server.
- Second save: a second tap while sending does nothing.
- Account type: owner, manager and admin get the same editor; a non-member gets no editor, unchanged.
- Off or not loaded: no switch; while the check loads the button is grey with "Checking what is left". A live event shows none of this.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: 390x844 and 320 wide, nothing spills sideways / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.

## Prototype checklist
- [ ] Class card with no start time is on the page, red, "Add a start time"; tap opens that class
- [ ] Venue chip red "Add a venue" when missing; tap opens venue search
- [ ] Tickets chip red "Add a way to pay" when missing; tap opens price or tickets
- [ ] Flyer chip red "Add a flyer" when missing; tap opens flyer sheet
- [ ] "+ Add a class or party" box red when there is no class; tap opens new class sheet
- [ ] One-off: venue, date, name and other fact rows red when missing; tap opens that row's sheet
- [ ] Bar "Put it live · N things left": N equals red places; tap scrolls to the first
- [ ] Bar with nothing left reads "Put it live"; one tap goes live, then the live note shows
- [ ] Bar line "Goes live from <date>" when passed dates will be dropped
- [ ] Bar takes the place of the event footer on a draft

Rule: end the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.
