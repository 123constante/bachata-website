# Handover: sign-up stage 2 screens (ticket dt_c78e1c4c95c4)

**Update, ticket dt_ecf8704994ea:** the tests below are done and the screens were walked. The PR body to paste is `docs/handover/pr-4039-body.md`. Left: the isolation check's allow-list (`scripts/**`, orchestrator), pasting the body and title into PR #4039, a real phone.

Branch `claude/signup-basics-draw`. Brief: branch `brief/signup-basics-web`, `docs/briefs/signup-basics-web.md` (v2).
State: PARTIAL. The app code for all 11 points is written and `npx tsc --noEmit -p .` is clean. Tests are NOT green, the
screens have NOT been looked at in a browser, and the PR body is not written. Not ready to merge.

## Done (code only)

1. `onNotNow` goes from OnboardingV3 to CreamMusts for members (`member` in OnboardingV3). Not for a new sign-up, nor for an
   account under 24 hours old that pressed "Start" (the buyer under a ticket). Photo gets `startWhy`.
2. Country: out of `MUSTS`; asked last with "Skip for now", remembered with `rememberSkipped`. A reload comes back to it (an
   empty draft is kept). Teacher journey: `withCountry`, never re-asked at the end.
3. Counter: required questions only; the missing-only flows show it; the teacher journey uses `countOf` ("1 of 7", country
   "Optional") instead of a fixed "n of 9".
4. "Not dancing yet" removed from all four places. A kept draft with it is dropped (`keptPicks`).
5. WhatsApp saves `show_whatsapp_publicly: true`; toggles gone.
6. Back from the start year: the photo, or the last basic question asked in this visit (`askedOver`).
7. `going`: only with a saved tap AND a way out "Back to the event" (`keepGoingTap` / `cameGoing` in YoureIn.tsx).
8. Name refused: `nameRefused` (questionOrder.ts), used by the sign-up and by the teacher journey.
9. `ProfileBox` has `ticket`; TicketsScreen passes it. MyTicketsPage is not in the brief's files, so it keeps today's words.
10. 480px column in posterSignup.css. The counter beside "Not now" was there already. teachWayIn.css needed nothing.
11. The `ExtraScreen` search placeholder comes from the question.

## Decisions the reviewer should see

- **Country is NOT in `EXTRAS`, though the brief says so.** It is its own constant, `COUNTRY`. Two reasons: what is in EXTRAS
  is named on Home and offered to finished members (`useFirstQuestion`), against "never asked of an account that finished
  before"; and `profileFinishApi.ts`, outside the brief's files, would have to change. Whether it is answered is read from the
  profile itself, so the old and the new server list both work.
- Teacher on the OLD server list who skips the country: `journeyDue.ts` (outside the brief) still sees `nationality` missing
  and opens the journey again on the next visit. The SQL job removes the cause. Prod today: 0 teachers miss only the country.
- The drawing's own demo CSS hides the first year row and passes no `ticket`; `prototype/` was left alone, so if rebuilt it
  misses "Less than a year" and shows today's ticket-box words.
- `WinnerFlow` (raffle) shares `YEAR_OPTIONS`, so it loses "I don't dance yet" too.

## Open: tests

Last runs: 27 failing in dancer-app onboarding, `screens/__tests__` and tickets; 19 in setup-profile, teacher-way-in, raffle-win.
Read one by one they look like pins on the old behaviour, but that is NOT proven for each. Check each before changing it:

- expect the country as the first must, or "5 of 7" / "5 of 8", or `left` counting it: questionOrder.table, MoreQuestionsFlow,
  HoldForMoreQuestions (its "something left" example is the country), moreBeforeLeaving, questionDoors
- reach "You're in" with no country saved, so the new last question is on screen: creamSignup, joinChunkFails,
  posterOrganiserFirst, questionCounters, signupFixes
- "n of 9", "I don't dance yet", country as the only missing answer: TeacherDancerJourney; also WinnerFlow
- "7 things left" under a ticket: TicketsScreen.poster (2 of its tests already failed on this branch before this work)

One real bug was found this way and fixed: a finished person arriving on /app/welcome was asked the country.

New tests still to write (they must fail on the unfixed code): Not now for member / buyer / new; country skip, remembered,
reload, old and new server list, finished member; Back from the year in both flows; going line with and without a tap; name
refused, with capitals only and with no old name; ticket box both ways; WhatsApp save; old draft `none`; double tap.

## Open: the rest

- Browser walk at 390x844, 320 (no sideways spill), 1280, against the drawing (`node prototype/signup-basics/build.mjs <dir>`).
- Check by hand: buyer's Back on question 1 lands on the ticket with `?o=` kept; `/finish-profile` country screen.
- Every CI job step that applies; then the PR body (real data, Phone QA, CI table, coverage table).
- The git hooks in `.githooks` were skipped by git in this container (files not executable), so no pre-push gate has run.
- Task rule: no `gh api`; plain git only.

## Prod shapes (read only, counts, 2027-01-02; accounts by the server's missing list)

Nothing missing 83. Photo + country + year + partner 42. All seven 25. Country + partner 23. Partner only 23. Year + partner
20 (and 2 teachers). Country only 10 (now left alone). Country + year + partner 7. Photo + country 6. WhatsApp is missing for
17 teacher, DJ or organiser accounts. `show_whatsapp_publicly` is false for 2 accounts, both with a saved number, so neither
is asked again. `not_dancing_yet` is true for 0 accounts.
