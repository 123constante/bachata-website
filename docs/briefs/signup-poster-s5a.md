Sign-up redesign S5a: name, city, lead and done screens
Brief-version: 2
Branch: claude/signup-poster-s5a
Size: 4 files, 390 lines
Model: opus (save in the sign-up flow)
Design: frozen mockup, spec files on branch brief/signup-poster

## Goal
With `flags.dancerSignupPoster` ON, steps 2-4 (name, city, lead) and the finished screen match the mockup, and each saves exactly what today's cards save. Flag OFF = today's behaviour exactly, with a test proving it.

## What main lacks
- extends: the poster frame shows today's `NameCard`, `CityCard`, `RoleCard` as step bodies, and finishing the bio step leaves with no finished screen -- grep: PosterFrame

## Spec
`git fetch origin brief/signup-poster`, then `git show FETCH_HEAD:docs/design/signup-poster/spec/<Case>.json` for cases Name, City, No-city-match, Lead, Done (exact text, sizes and CSS; PNGs beside them). Never run `gh api`.

## What to build
0. Write INVENTORY.md first: every field, state and option of the name, city, lead and finished screens in the admin app, the current Website (`steps.tsx`, `neon/`) and the public dancer page, with file:line, GAPs listed. Report the coverage count in the PR body. Do not commit it.
1. Flag ON: poster versions of name, city and lead in a new `PosterSteps.tsx`. Copy, classes and sizes from the spec. Do not change `steps.tsx` or `neon/`.
2. Name: one first-name field; save `first_name` only, trimmed. A stored `display_name` is never cleared or overwritten. Enter submits.
3. City: inline search and result rows as drawn (not the popover picker), RPC `search_cities_any_v1` (`p_query`, `p_limit`; returns `city_id`, `city_name`, `country_name`), debounced. Save `based_city_id`. A city already saved stays visibly picked even when it is not in the first results. Changing the search text never clears the pick. A failed search says so and lets the person retry; it must not read as "no match". "Message us" keeps today's `ADD_CITY_MESSAGE` link.
4. Lead: the three drawn options mapped to the existing `ROLE_CHOICES` values; save `dance_role`.
5. Errors: a failed save shows the message and keeps what was typed or picked. Disabled Continue shows the spec's reason line.
6. Done: when the bio step ends the flow (saved or skipped), show the finished screen; its button runs today's `finishSetup` (keeps `returnTo`). No timer. The sentence is "Welcome to the bachata scene." (the spec's "London" word is dropped on purpose: any city). The second line and button stay as drawn. Not shown for a Home bio top-up (`bioOnly`). A reload after it goes where today's finished profile goes.
7. Flag ON: no confetti on any step.
8. Spec CSS: counter colour `#6b645b`, content bottom padding 4px, back glyph as drawn, Continue at y=756 at 390x844 (check this against the Roles step too). Scope every rule under `.poster-signup`. Explicit px sizes. JSX punctuation as HTML entities or \u escapes.

## Failure list (test each)
`first_name_required`, `city_required`, `invalid_role`, rate limit, offline save, search failure, Back after a failed save.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
2. `src/modules/dancer-app/screens/onboarding/PosterSteps.tsx` (new)
3. `src/modules/dancer-app/screens/onboarding/posterSignup.css`
4. `tests/client/onboardingPosterSteps.test.tsx` (new)

Obey the dancer-area isolation guard: if an import you need is not allowed, stop and say so on this issue. No unused exports (knip).

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip, the isolation guard, every other CI step that applies. If you cannot stay inside these files, stop and say so on this issue.
