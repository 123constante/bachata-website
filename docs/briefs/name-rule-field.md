# Brief: name rule: one first-name field on the sign-up and finish screens
Brief-version: 2
Branch: claude/name-rule-field
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 700 lines
Design: branch claude/name-rule-draw at 2c9503777, folder prototype/name-rule/ (owner "Build this" 2026-12-28, version 1798421828-7eab, mockup FROZEN); approved page https://claude.ai/artifact/UCoRZaut8D1jQ6c3Q84EUm

## Goal
First names need 3+ letters (any language) and at most 40 characters. The sign-up name step, the fallback question and Finish your profile look and behave exactly like the drawing.

## What main lacks
- one first-name field with guidance under the box -- grep: FirstNameField
- three letter minimum and forty character limit for first names -- grep: FIRST_NAME_TOO_SHORT

## Files
- src/modules/dancer-app/firstNameRule.ts
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
- src/modules/dancer-app/screens/onboarding/steps.tsx
- src/modules/dancer-app/screens/onboarding/neon/NeonAuthSteps.tsx
- src/modules/teacher-way-in/TeachQuestionsPage.tsx
- src/pages/Auth.tsx
- src/pages/FinishProfile.tsx
- src/lib/profileCompletion.ts
- src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx
- src/modules/organiser/home/onboarding/dancer4/dancer4Model.ts
- tests/client/firstNameLetter.test.tsx
- src/modules/dancer-app/FirstNameField.tsx (new)
- src/modules/dancer-app/firstNameField.css (new)
- src/modules/organiser/home/onboarding/dancer4/nameStep.css (new)

## What to build
The drawing is the spec. `git fetch origin claude/name-rule-draw`, read prototype/name-rule/vite.config.mjs: its DANCER4 and POSTER swap pairs are the exact additions the app files need. Read them; do not describe or restyle.
1. MOVE these drawn files verbatim (git checkout from the draw branch into the src paths under Files; change import paths only, small additions allowed, no rewrites): firstNameRule.ts (replaces the live file), FirstNameField.tsx, firstNameField.css, nameStep.css. Do not commit the prototype folder.
2. Apply the POSTER pairs to PosterSteps.tsx and the DANCER4 pairs to Dancer4Flow.tsx. The words in prototype model.ts go into dancer4Model.ts; disabledReason for first_name uses the new rule. savedName becomes a real Dancer4Flow prop fed from the stored profile. main has changed Dancer4Flow, Auth and FinishProfile since the drawing: if a swap anchor no longer matches, keep the same visible result and say so in the PR.
3. The new rule signature is firstNameProblem(raw): update every caller (steps.tsx, NeonAuthSteps.tsx, TeachQuestionsPage.tsx, Auth.tsx, and any other git grep finds; a caller's own empty-state text stays). Every name that is saved goes through cleanFirstName.
4. profileCompletion.ts: "has a first name" means the rule passes, so a short saved name counts as missing and the reminder leads to Finish your profile. Check every reader of that helper for a redirect loop.
5. FinishProfile.tsx: the plain form (no dancer-area access fallback too) uses the same field and shows the saved short name in the box. Heading for a saved short name: "Type your full first name"; line: Your name is saved as "D". Names now need 3 letters or more.
6. Typed input is never lost on any save error. Continue sits under the box while the keyboard is open.
7. Tests: rule table (1, 2, 3 letters, "J.R.", non-Latin, 41 chars, double spaces), each changed screen refuses a 2-letter name, a saved short name is kept in the box, profileCompletion with a short name. Run new tests against unchanged main first.
Not in this job: other name screens (class join, teacher check, profile editor, claim, admin join, add person), Dancers page, raffle-win (another job owns it), SQL.

## Prototype checklist
- [ ] Quiet line "At least 3 letters." before typing on the sign-up step
- [ ] "1 more letter." guidance and three dots while typing, never red before a tap
- [ ] Tap or keyboard Go on a short name turns the line red; button looks off but answers
- [ ] "Your profile will say X" once it passes; count shows from 30 characters; 40 max
- [ ] Saved short name: new heading, saved name in the box, cursor after it
- [ ] Fallback question: "What is your first name?", "Dancers and organisers see it on your profile.", "Save my name" when it is the only step, no "Step 1 of 1", "Try again" after a failed save
- [ ] 390x844 and 320 wide: nothing spills sideways
Any tap that leaves the prototype = not done; end the handover with a TAP TABLE: button | destination | prototype/OLD.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign-up name step is public and refuses short names; Finish your profile keeps today's signed-out behaviour.
- No signal: save error shows, typed name stays, button reads Try again where drawn.
- Reload or Back: the stored name is read again; a short stored name shows in the box; no loop between the reminder and Finish your profile.
- Second save: Continue and Go are ignored while busy; saving the same name twice is harmless.
- Account type: the rule is the same for dancers, teachers and DJs; organiser-only accounts are unaffected.
- Off or not loaded: no switch; while the profile is loading the box must not overwrite what the person already typed.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
