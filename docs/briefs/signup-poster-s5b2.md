Sign-up redesign S5b2: photo, bio and bad link screens
Brief-version: 2
Branch: claude/signup-poster-s5b2
Size: 4 files, under 400 lines
Model: opus (save in the sign-up flow)
Design: frozen mockup, spec files on branch brief/signup-poster

## Goal
With `flags.dancerSignupPoster` ON, steps 8-9 (photo, bio incl. bad link) match the mockup, and each saves exactly what today's cards save. Flag OFF = today's behaviour exactly, with a test proving it.

## What main lacks
- extends: the poster frame still shows today's `PhotoCardV3` and `BioLinksCardV3` as step bodies -- grep: PosterFrame

## Spec
`git fetch origin brief/signup-poster`, then `git show FETCH_HEAD:docs/design/signup-poster/spec/<Case>.json` for cases Photo-compulsory, Photo-added, Bio, Bad-link (exact text, sizes and CSS; PNGs beside them; behaviour in `journey.html.md`). Every `.o` and `.go` button also has `box-shadow: 3px 3px 0 #151311` (the json omits shadows; disabled `.go` has none). Never run `gh api`.

## What to build
0. Write INVENTORY.md first: every field, state and option of the photo and bio screens in the admin app, the current Website (`stepsV3.tsx`, `neon/`, `bioModel.ts`, `screens/photo/`, dancer edit) and the public dancer page, with file:line, GAPs listed. Report the coverage count in the PR body. Do not commit it.
1. Flag ON: poster versions of both screens in `PosterSteps.tsx`, reusing `Foot` and `Head`. Do not change `stepsV3.tsx`, `steps.tsx`, `neon/`, `bioModel.ts` or `screens/photo/`.
2. Photo, no photo: dashed face box, "Take photo" and "Choose from my photos" (both do today's `photoHandoff` navigate, as `onPickPhoto` does now), disabled "Use this photo" with the reason line. With photo: the dancer's real photo in the face box, "Take another" (same handoff), "Use this photo" moves on as today's Continue.
3. Bio: textarea and link box (keep `aria-label`, `inputMode`, `autoCapitalize`, `autoCorrect` and test ids), "Finish", "Skip for now". Same `bioLinkResult`, same save, same skip.
4. Bad link: when the link is refused (client `linkTarget`/validate error on the link field, or server `invalid_handle`), show the drawn text "That link does not look right. Paste the full address, starting with https://" and lay out as the Bad-link spec (no Skip while the error shows; editing either box clears the error). Bio errors (`bio_too_long`, `bio_has_link`) and network errors keep today's messages and keep Skip. Check what a value such as "insta amara" does today and make it reach the drawn message.
5. Bio-only entry (`bioOnly`): no step counter, Back behaves as today.
6. Leftover from S5b1: opening the partner sheet moves focus to its Close button; closing it returns focus to Continue.
7. Scope every rule under `.poster-signup` / `data-look="poster"` as the existing file does. Explicit px sizes. JSX punctuation as HTML entities or \u escapes.

## Failure list (test each)
Bio save failed; offline; rate limit; bad link; Back then return keeps bio and link; empty boxes send nothing; untouched prefilled link sends nothing; Skip saves nothing; no double submit on Finish.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
2. `src/modules/dancer-app/screens/onboarding/PosterSteps.tsx`
3. `src/modules/dancer-app/screens/onboarding/posterSignup.css`
4. `tests/client/onboardingPosterPhotoBio.test.tsx` (new)

Obey the dancer-area isolation guard: if an import you need is not allowed, stop and say so on this issue. No unused exports (knip). No handover files in the branch.

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip, the isolation guard, every other CI step that applies. If you cannot stay inside these files, stop and say so on this issue.
