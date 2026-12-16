Sign-up redesign S5b1: styles, years and partner screens
Brief-version: 2
Branch: claude/signup-poster-s5b1
Size: 4 files, 395 lines
Model: opus (save in the sign-up flow)
Design: frozen mockup, spec files on branch brief/signup-poster

## Goal
With `flags.dancerSignupPoster` ON, steps 5-7 (styles, years, partner and its partner sheet) match the mockup, and each saves exactly what today's cards save. Flag OFF = today's behaviour exactly, with a test proving it.

## What main lacks
- extends: the poster frame still shows today's `StylesCardV3`, `YearsCardV3`, `PartnerCardV3` and `PartnerSheetV3` as step bodies -- grep: PosterFrame

## Spec
`git fetch origin brief/signup-poster`, then `git show FETCH_HEAD:docs/design/signup-poster/spec/<Case>.json` for cases Styles, Years, Partner-question, Partner-sheet (exact text, sizes and CSS; PNGs beside them; behaviour in `journey.html.md`). Every `.o` row/chip and `.go` button also has `box-shadow: 3px 3px 0 #151311` (the json omits shadows; disabled `.go` has none). Never run `gh api`.

## What to build
0. Write INVENTORY.md first: every field, state and option of the styles, years, partner and partner-sheet screens in the admin app, the current Website (`stepsV3.tsx`, `neon/`, dancer edit) and the public dancer page, with file:line, GAPs listed. Report the coverage count in the PR body. Do not commit it.
1. Flag ON: poster versions of the four screens in `PosterSteps.tsx`, reusing its `Foot` and `Head`. Do not change `stepsV3.tsx`, `steps.tsx` or `neon/`.
2. Styles: multi-pick pill chips from `FAVORITE_STYLE_OPTIONS`; save `favorite_styles`. Disabled Continue shows the spec's reason line.
3. Years: full-width rows with the spec's labels ("Less than a year", "1 year ago", "N years ago"); values and range from `@/lib/yearsDancing` (same stored start year as `YearsLadder`); save `dance_started_year` only. An untouched or unchanged answer sends nothing. A stored year starts selected and scrolled into view. Rows scroll above Continue, which stays at y=756.
4. Partner: "Yes, I am" only selects. Continue with Yes opens the sheet; Continue with No saves as today (`partnerDelta`).
5. Sheet (spec Partner-sheet): "Close" closes without saving and keeps what was picked; Save stays disabled, with the spec's reason line, until kind, their role and years are picked; Save saves `partnerDelta` and moves on. A failed save shows the error on the partner screen with the draft kept; Continue reopens the sheet filled in. The message field keeps `PARTNER_DETAILS_MAX`.
6. Two leftovers from S4b/S5a: the disabled Continue on the Roles step has `box-shadow: none`; the city search Enter handler does nothing while `e.nativeEvent.isComposing`.
7. Scope every rule under `.poster-signup` (the sheet too, or a class only the poster renders). Explicit px sizes. JSX punctuation as HTML entities or \u escapes.

## Failure list (test each)
Save failed on styles, years, partner No and partner Save; offline save; rate limit; Back after a failed save keeps picks; unchanged years sends nothing; Close then reopen keeps the sheet draft.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
2. `src/modules/dancer-app/screens/onboarding/PosterSteps.tsx`
3. `src/modules/dancer-app/screens/onboarding/posterSignup.css`
4. `tests/client/onboardingPosterPicks.test.tsx` (new)

Obey the dancer-area isolation guard: if an import you need is not allowed, stop and say so on this issue. No unused exports (knip).

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip, the isolation guard, every other CI step that applies. If you cannot stay inside these files, stop and say so on this issue.
