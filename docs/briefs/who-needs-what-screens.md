# Who still needs what: job 2, the website screens

Owner said "Build this" on 2026-12-25. The design is the drawn screens (mockup) on branch `draw/who-needs-what`, head `f7a9ff738`,
preview route `/draw/who-needs-what?s=nationality|languages|year|surname|instagram|phone|styles|bio`.

Start your branch from `draw/who-needs-what`, then merge `origin/main` into it. The drawn view files move into the app as they are:
`src/modules/setup-profile/MoreQuestions.tsx` and `src/modules/raffle-win/profile/WinnerExtraStep.tsx`. Small additions only; do not rewrite them.
`src/pages/DrawWnw.tsx` shows the option lists and their order (common countries and languages first). Move that into real data files,
then delete `DrawWnw.tsx` and its route, and undo the drawing-only lines in `AppChrome.tsx` and `AnimatedRoutes.tsx`.
Leave `StopEmailsView.tsx` on the draw branch out of your branch (job 3 builds it).

## The database (already live on production)
"Finished" is now 7 things: photo, first name, city, lead or follow, nationality, languages, start year.
- `my_profile_missing_v2()` reads what the signed-in dancer lacks.
- `my_profile_finish_save_v2(payload)` saves. Keys: `nationality`, `languages`, `dance_started_year` (number), `not_dancing_yet`, `instagram`,
  `no_instagram`, `surname`, `phone`, `dance_styles`, `bio`. Any other key is refused. Empty answers never wipe a stored one.
- The answer holds `missing`, `finished`, `values`, `not_saved`. `not_saved: ["phone"]` means another account holds that number: say so on the phone screen.
- Read the exact shapes in the admin repo migration `20270328100028_who_needs_what_v1`, or check them read-only on production.
- Photo, first name, city and lead/follow keep their existing save paths.

## What to build
1. Sign-up and the finish-profile screen ask all 7, one per screen, only what is missing. Order for the new ones: photo, nationality, languages, start year.
   Start year has "I don't dance yet", which counts as answered. Saved answers survive Back and reload.
2. Raffle winner: after a win, ask everything missing of the 7 plus surname, Instagram (with an "I don't have it" tick), phone, dance styles and bio,
   all required, in the drawn raffle look. Leaving half way and returning by the same link keeps what was saved. Raffle entry stays phone-only.
3. Gates do NOT change in this job. Going, rating, door, organiser and teaching still need only the 4 old things (`profile_complete_v1`).
   So no screen may block someone, or loop them, for a missing nationality, languages or start year.
4. Fix any "four things" wording you touch in `SetupProfileScreens.tsx` and `dancer4Model.ts`.

## Rules
- Typed input is never lost on any error. Upload fails, half the fields save, two taps, an empty box wiping an old value: test each.
- Six situations on every screen and save: signed out (sign in, then back to the same step), no signal (typed stays, retry), reload or back
  (saved kept), second save (no double), account type (a non-dancer organiser or teacher answers the same as a dancer; "I don't dance yet" covers start year),
  off or not loaded (never treat as unfinished while loading).
- Nothing is pre-filled by guessing. Phone is private. Surname and Instagram follow the existing hide/show switches.
- Nothing may spill sideways at 320 wide.
- No switch. Undo is reverting the PR.
- Do not merge, approve or apply anything. Stop after the push and report: files changed, what was tested, what was not.

Brief-version: 2
Size: 14 files, 900 lines

## What main lacks
- changes: the three new profile questions are not asked anywhere -- grep: MoreQuestions
- changes: the raffle winner is not asked surname, Instagram, phone, styles and bio -- grep: WinnerExtraStep
- changes: nothing calls the 7-thing read and save -- grep: my_profile_finish_save_v2

## Files
- src/modules/setup-profile/MoreQuestions.tsx
- src/modules/raffle-win/profile/WinnerExtraStep.tsx
- src/modules/setup-profile/
- src/modules/raffle-win/
- src/modules/organiser/home/onboarding/dancer4/
- src/pages/FinishProfile.tsx
- src/pages/RaffleWin.tsx
- src/pages/DrawWnw.tsx (delete)
- src/components/AppChrome.tsx, src/components/AnimatedRoutes.tsx (remove the drawing lines)

## Six situations
- Signed out: sign in, then back to the same step.
- No signal: typed answers stay on screen with a retry.
- Reload or Back: saved answers are kept and the same step returns.
- Second save: nothing is doubled; empty answers never wipe a stored one.
- Account type: organiser and teacher accounts answer the same questions; "I don't dance yet" covers start year.
- Off or not loaded: never treated as unfinished while loading.
