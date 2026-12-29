# Handover: the short join (PARTIAL)

Branch `claude/short-join-draw`, PR #3867 (still has the drawing's title and body). Brief: branch `brief/short-join-draw`,
`docs/briefs/BRIEF-short-join-build.md`. Ticket dt_3dfc157a7a31. Do not merge: 94 unit tests are still red.

## Stopped, needs the owner: WhatsApp for new DJs and organisers
Checked read-only on the live database, 2026-12-29. `my_profile_finish_save_v2` raises `whatsapp_not_allowed` unless
`_profile_whatsapp_applies_v1` is true: an active `teaching` or `djing` row in `person_roles`, or an organiser seat.
`set_my_role_intent_v1` grants none of these, so the answer cannot be saved. The brief says no SQL, and to stop and report.
Nothing was built for it: the join asks WhatsApp only when the server lists it. Two ways on:
an admin-repo migration that lets a stored intent count, or keep asking it once the role is on (what happens now).
The same holds for a teacher asked here instead of in the teacher journey (journey off, organiser too, or going to an event).

## Done
- `POSTER_STEPS` = name, city, lead, photo; then the server's missing list, then "You're in". Counter "1 of 7", required only.
- Roles question gone. The sign-up's roles are read and saved quietly (`saveRoles` in OnboardingV3); a failed save is tried
  again at the end and on the next visit. "Already listed?" gone from the join, and its mark from AuthCallback.
- Teacher intent goes straight to the teacher journey. Back on its first question goes to /app/home (going to /app/welcome
  would loop).
- Teacher journey order: name, city, lead, photo, nation, dyears, partner, wa, styles. "I don't dance yet" added.
  A journey kept in the old order is moved by `inNewOrder` (journeyState.ts).
- Partner line goes through `save_my_dancer_profile_v2`, sent before the finish save, so a failure leaves the question open.
- Phone Back on "Your ideal partner" returns to the yes or no.
- Invite, `claim=1` and organiser targets: required questions asked, skippable ones not (`useMoreQuestions`, `asksWhatIsMissing`).
- Failed or slow list read in the poster join: error screen with "Try again". `ask=signin` still carries on silently.
- Back on the first question after the photo returns to the photo.
- /dancers banner (`requiredOnly`) now asks the must-answer ones too, in OnboardingV3 and FinishProfile.
- Home finish line counts the required list. Reminder link resumes at the first missing required answer.

## Left, in this order
1. Red tests, all still walking the old nine steps:
   - tests/client: onboardingPosterDrafts 9, Frame 6, Listed (whole file: imports the removed `alreadyListedMarkKey`),
     PhotoBio 29, Picks 11, Roles 7, Steps 4, notListedCard 4.
   - src: onboarding/__tests__ bringBack 1, questionCounters 5, signupFixes 6, teachDoor 8; src/pages FinishProfile 4.
   - Keep the bio cases by opening `/app/welcome?step=bio` (PosterBio still lives there). Styles, years, partner and roles
     cases test screens that left the join: cover the same behaviour in MoreQuestionsFlow or the quiet save, and say so in the PR.
   - Not looked at one by one yet, so any of them may be a real fault, not only an old expectation.
   - The rest of the unit suite was last run before the final test edits.
2. `tsc -p tsconfig.app.json`: 1 error, signupFixes.test.tsx imports the removed `PosterStyles`.
3. knip: `PARTNER_GROUPS` in moreQuestionData.ts is unused now; delete it.
4. `check:dancer-area-isolation` red on prototype/short-join/* and setup-profile/countryMark.tsx, both from the drawing commits.
   Read the lists at the top of the script, then remove the prototype or add the seam.
5. Dead now, tidy: the roles, styles, years and partner keys in posterDraft.ts `PosterDrafts`.
6. Tests still to write: quiet role save (saved, failed, retried), teacher straight to the journey, /dancers banner asks the
   musts, chunk failure, reminder link with only musts left, every dropped field editable at /app/me/edit.
7. The e2e specs that walk onboarding (tests/e2e/dancer-app/onboarding, photo, reachability, welcome-scroll,
   tests/e2e/dancer-home), then walks at 390x844 and 320.
8. `npm run lint`, `check:integrity`, `npm run build`, bundle budgets (YoureIn is lazy), PR title and body.

## Decision to put in the PR
A member who has the four but lacks a required answer, signing in towards an invite, claim, door or organiser page, is still
not stopped at sign-in (`askSkips` in resumeOnSignIn.ts unchanged): it would hold up door staff and claim links. The questions
are asked when they pass /app/welcome or /finish-profile. The brief could be read as wanting them asked at sign-in as well.

## Verified / Not verified
- Verified: the live functions named above, read-only. 691 tests in setup-profile, teacher-way-in, questionDoors,
  moreBeforeLeaving, posterOrganiserFirst, posterScreenCheck and posterWalkA pass. check:mojibake passes.
- Shapes surveyed: only 10 live profiles with a `created_by`; all 10 lack a basic, a must and WhatsApp. No full shape survey.
- tsc run on the handover commit: 0 errors in app files, 1 in a branch test file.
- Not verified: any browser or phone walk, e2e, lint chain, build, integrity, preview URL, PR checks.
- PR #3867's title and body were not changed: `gh pr` is refused in this session and the ticket forbids `gh api`.
