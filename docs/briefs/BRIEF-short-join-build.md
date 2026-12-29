# BRIEF: build the short join (owner "build this" 2026-12-29)

Brief-version: 2
Size: 15 files, 1200 lines

Repo: 123constante/bachata-website. Branch: `claude/short-join-draw` (the drawing; PR #3867). Build on this branch, same PR.
Do NOT run `gh api` (it hangs on a permission prompt). Start: `git fetch origin main claude/short-join-draw`, check out the branch, merge `origin/main`.

## What main lacks
- changes: short join order (four basics, then the missing list) -- grep: POSTER_STEPS
- changes: teacher journey order, photo 4th -- grep: journeyState
- changes: partner line saved by the v2 save -- grep: partner_details

## What to build
One person, one profile. Join asks only the required answers, then skippable ones, then "You're in".
Required: photo, first name, city, lead/follow, nationality, start year ("I don't dance yet" counts), partner yes/no; WhatsApp for teacher, DJ, organiser. Styles and bio are not required.

The drawing is the look. Screens already changed on this branch (`PosterSteps.tsx`, `MoreQuestionsFlow.tsx`, `YoureIn.tsx`, `countryMark.tsx`, `moreQuestionData.ts`, `teacher-way-in/views/Journey.tsx`) are the real app files: keep their markup and CSS, small additions only. `prototype/short-join/main.tsx` shows the exact order and counters for every case. The mocks in `prototype/` never ship into app code.

1. Dancers: `POSTER_STEPS` (modelV3.ts) = name, city, lead/follow, photo. Then `MoreQuestionsFlow` asks the server's missing list (`questionOrder.ts` MUSTS, then EXTRAS with "Not now" / "Skip the rest"; styles and bio join the extras). Counter counts required only. The roles question is removed; after "You're in" one line "Do you teach, DJ or run events?" to Your areas. The "Already listed?" message leaves the join.
2. Teachers (teach/teacher intent): save the role intent silently, go straight to the LIVE teacher journey (`openJourney`, TeacherDancerJourney). No dancer questions first. Reorder `teacher-way-in/journeyState.ts` to name, city, lead, photo, nation, dyears, partner, wa, styles (counters 1 to 9 follow), then extras; add "I don't dance yet". The journey already saves its answers: do not wire them a second time. Check its server resume still works with the new order, also for a half-done journey saved in the old order.
3. DJ and organiser intent: save the intent silently (moved from the old roles step, OnboardingV3.tsx), ask the required answers including WhatsApp, then the DJ/organiser route as today.
4. Invite, `claim=1` and organiser-setup targets: the required questions are still asked before the person moves on (`questionOrder.ts pageComesFirst` skips them today). Fix every caller of what you change.
5. A failed or slow read of the missing list at sign-up shows the standard error screen with "Try again", keeps answers, and never ends sign-up (`BeforeLeaving.tsx`, `MoreBeforeLeaving.tsx`, `OnboardingV3.tsx` near line 559).
6. `/finish-profile` and the Home finish card use the same required list and the new screens.

## Faults to fix (each with a test that fails first)
- Partner line: `moreQuestionData.ts` sends `partner_details` to `save_my_dancer_profile_v1`, which refuses it (`unknown_key`). Send it through `save_my_dancer_profile_v2`; a failed second call keeps the typed line and can be retried.
- New DJs and organisers are never asked WhatsApp: `set_my_role_intent_v1` records intent only and grants no role, so the server list omits `whatsapp`. Fix in the screen (add it when the intent is teacher, DJ or organiser). No SQL. If the save refuses WhatsApp for them, stop and report.
- Phone Back on "Your ideal partner" skips past the partner question (`MoreQuestionsFlow.tsx` popstate).
- Teacher WhatsApp: the live journey's save and show-on-profile behaviour must not get worse.

## Journeys (test each; ends with the server missing list empty)
/auth emailed code; "I'm going" popup (back to the event, RSVP kept); rating and festival popups; join cards, home popup, /dancers banner; reminder link `/app/welcome?r=` (resumes at first missing); claim/class/ambassador/door/invite link; /teach; organiser intent; half-way through the old nine (only missing required asked, never a dropped one); already has the 4 but required missing (asked at sign-in); signed out on /app/welcome (to /auth and back); old half-finished member taps "I'm going". Raffle win and ticket sign-in: no join at that moment (unchanged). Every dropped field can still be edited at `/app/me/edit`; prove it.

## Files
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx, modelV3.ts, BeforeLeaving.tsx, MoreBeforeLeaving.tsx, PosterSteps.tsx
- src/modules/setup-profile/MoreQuestionsFlow.tsx, questionOrder.ts, moreQuestionData.ts, YoureIn.tsx, countryMark.tsx
- src/modules/teacher-way-in/journeyState.ts, TeacherDancerJourney.tsx
- their tests and the e2e specs that walk onboarding

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: /app/welcome goes to /auth and comes back to the same place.
- No signal: the typed or picked answer stays; photo button offers retry; a failed list read shows Try again.
- Reload or Back: previous question, typed input kept, including inside the partner detail screen.
- Second save: busy lock; an unchanged answer is not sent again.
- Account type: dancer, teacher, DJ, organiser, and intent with no role granted yet each get the right questions.
- Off or not loaded: lazy chunk failure shows the standard screen; teacher journey off (`journeyOn()` false) still asks teachers the required answers.

## Rules
No SQL, no new switch (undo = revert PR). HTML entities in JSX, no raw Unicode punctuation. Do not touch the calendar files listed in CLAUDE.md.
Before the last push run what CI fails most: unit tests, typecheck ratchet, `npm run lint`, `npm run check:integrity`, the onboarding e2e specs, `npm run build`. Push in slices. PR: rename #3867 to a feature title, fill the PR template incl. "Verified on real data" (be honest about "Not verified"), and state minutes taken and redos.
