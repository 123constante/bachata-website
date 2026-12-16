Sign-up redesign S5a review fixes (PR #3422)
Brief-version: 2
Branch: claude/signup-poster-s5a
Size: 3 files, 60 lines
Model: sonnet (small named fixes from a review)
Design: frozen mockup, docs/design/signup-poster/journey.html.md and spec/ on branch brief/signup-poster

## Goal
Independent review of PR #3422 (head 986101dbe) failed on two points. Fix them and two small mockup differences on the same branch, with new commits (no rebase, no force push, no new PR).

## What main lacks
- extends: the S5a poster screens on claude/signup-poster-s5a -- grep: PosterDone

## What to build
0. Write INVENTORY.md first: every field, state and option of the screens touched here (roles, name, city, lead, finished) in the admin app, the current Website and the public dancer page, with file:line, GAPs listed (the admin repo may not be attached: say so). End with a coverage count. Do not commit it.
1. Resume bug, `OnboardingV3.tsx` `endFlow`: when it shows the finished screen, also call `flag('clear')` (the sessionStorage photo flag). Today a reload on the finished screen reopens the photo step. Test: set the flag, reach the finished screen, remount, assert the photo step does not show.
2. Shadows, `posterSignup.css`: the mockup has `box-shadow:3px 3px 0 var(--ink)` on `.f,.o` and on `.go`, and `box-shadow:none` on `.go:disabled`. Add the same (ink = #151311) to the S5a input, option rows, "No match" card if the mockup draws it as `.o`/`.f`, Continue / Done, and to the Roles cards and button already on main. Keep the focus ring visible on the focused input.
3. Continue / Done renders 350px wide; the spec says 354px on all screens. Fix.
4. Back glyph: spec `button.back` is Arial 13.3333px weight 400; the branch has 26px. Use the spec value (the 44x44 tap target stays).
5. City input: pressing the keyboard's Search / Enter key blurs the input so the keyboard closes.

## Files
Only these (large-file writes go through `scripts/safe-edit.py`):
1. `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
2. `src/modules/dancer-app/screens/onboarding/posterSignup.css`
3. `src/modules/dancer-app/screens/onboarding/PosterSteps.tsx`
4. `tests/client/onboardingPosterSteps.test.tsx`

All new CSS stays under `.poster-signup` / the poster look. No unused exports.

## Checks
Unit tests for onboarding, `npm run typecheck`, knip, the dancer-area isolation guard. In the hand-off, state what was not verified.
