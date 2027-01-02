# Brief: Sign-up stage 2 screens: one basics step, Not now, approved drawing live
Brief-version: 2
Branch: claude/signup-basics-draw
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 15 files, 1000 lines
Design: approved drawing prototype/signup-basics/ on this branch (owner "Build this" 2027-01-02). Its main.tsx is the spec: cases, order, words, demo CSS.

## Goal
One shared basics step for every way in. The branch already holds the approved wording in 5 app screen files; make the app behave and look like the drawing.

## What main lacks
- screens ask nationality as skippable and offer Not now on every question -- grep: onSkipNationality

## Files
- src/modules/dancer-app/screens/onboarding/CreamMusts.tsx
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
- src/modules/dancer-app/screens/onboarding/posterSignup.css
- src/modules/dancer-app/screens/cream/Signup.tsx
- src/modules/setup-profile/questionOrder.ts
- src/modules/setup-profile/moreQuestionData.ts
- src/modules/setup-profile/MoreQuestionsFlow.tsx
- src/modules/setup-profile/YoureIn.tsx
- src/modules/teacher-way-in/views/JoinQuestions.tsx
- src/modules/teacher-way-in/TeacherDancerJourney.tsx
- src/modules/teacher-way-in/teachWayIn.css
- src/modules/dancer-app/screens/tickets/TicketsScreen.tsx
- tests beside the files above (new or changed; up to 2)

## What to build
Inventory first: before editing, list every screen and state of the sign-up, finish-profile and teacher journeys that this changes (INVENTORY.md is NOT to be committed; put the coverage table in the PR body).

Read prototype/signup-basics/main.tsx first (node prototype/signup-basics/build.mjs <out dir> builds it). Screens are the app's own files; do not rewrite them, add the wiring.

1. "Not now" on every question asked of an EXISTING member (photo, name, city, lead/follow, start year, partner, WhatsApp, country): CreamMustsProps gets onNotNow, passed from OnboardingV3. A new sign-up and a buyer see no "Not now" on required ones. Wherever it shows on photo, pass startWhy "Add a photo so partners and organisers know you. You can do it later."
2. Nationality is skippable: out of MUSTS, into EXTRAS (server list drops it in the SQL job; client must work with BOTH the old and new server list). Asked once in the sign-up flow as "Last one, optional" with "Skip for now" (CountryScreen gets onSkip), skip remembered (rememberSkipped). Never asked of an account that finished before. TeacherDancerJourney and TeachCountry get the same skip. Prop name onSkipNationality where CreamMusts passes it.
3. Counter counts required questions only, one counting rule for all flows (four-basics flows show it too).
4. Remove the "Not dancing yet" choice everywhere it is offered (cream/Signup, JoinQuestions, PosterSteps, moreQuestionData). Saved not_dancing_yet members stay answered; do not write or clear it.
5. Pro sign-up (teacher, DJ, organiser): WhatsApp saves show_whatsapp_publicly true; remove the show/hide toggle in MoreQuestionsFlow and CreamMusts (drop shown/onShown). Never flip a saved true to false. The Edit profile switch stays.
6. Back from start year returns to the photo question.
7. Done screen: "You will be marked as going" only when the person came from a saved "I'm going" tap; wire `going` from it, never otherwise. Keep "Add more" and "Not now, go to Home".
8. Name refused by the server (it keeps the old name; re-read after save): "That name did not pass our rules, so we kept <old>. Try another."
9. Ticket box (ProfileBox): "Your ticket is ready" wording only when tickets exist; without a ticket keep today's words. Buyer question 1 has Back to the ticket.
10. Move the drawing's demo CSS that is not demo-only into the app stylesheets: 480px centred column for sign-up at 768px and up; counter sits left of "Not now".
11. ExtraScreen placeholder comes from the question.
Typed input is never lost on any error, reload or Back. Do NOT add or change any lock, gate or sign-in routing (a later job).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign in, then return to the same question (today's behaviour, keep it).
- No signal: question stays, typed input kept, "Try again".
- Reload or Back: opens at the first missing question; saved answers never re-asked; Back goes one question back.
- Second save: double tap or two tabs writes once, no error.
- Account type: WhatsApp only for teacher, DJ, organiser; dancers never see it.
- Off or not loaded: no profile or failed read shows "Try again"; old server list with nationality still works.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
