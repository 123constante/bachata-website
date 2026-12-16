Sign-up redesign S4c: Already listed card and Teacher/DJ landing
Brief-version: 1
Branch: claude/signup-poster-s4c
Size: 5 files, 300 lines
Model: opus (sign-in routing)
Design: https://claude.ai/artifact/3tug6qJp65gZDiwKaYBWcG (frozen v6); spec files on branch brief/signup-poster

## Goal
With `flags.dancerSignupPoster` ON, a person who picks Teacher or DJ on step 1 gets what today's sign-up gives them: the "Already listed?" offer and the Teacher/DJ landing. Flag OFF = today's behaviour exactly, with a test proving it.

## What main lacks
- extends: under the poster flow the roles are picked at step 1, after `/auth/callback` already decided, so both are lost -- grep: showsAlreadyListedStep

## Why it is lost (check before building)
`src/pages/AuthCallback.tsx`: an email-only sign-up carries no roles at the callback, so `signupIntentLanding` cannot move the landing, and `alreadyListedPending` is forced false when `posterWelcome` is set.

## What to build
0. Write INVENTORY.md first: every state of today's "Already listed?" card and Teacher/DJ landing (who sees it, who does not, where Continue goes), with file:line, and what the poster flow does with each. Report the coverage count in the PR body. Do not commit it.
1. Callback, flag ON and `posterWelcome`: when the dancer claim answered `no_match` and this is not a claim-link return, remember that in sessionStorage keyed by user id (key helper in `src/lib/auth-otp-routing.ts`). Blocked storage: no card, nothing breaks. No other callback behaviour changes.
2. Step 1 (roles): when that mark is set AND Teacher or DJ is ticked, show under the four role cards a compact box with `ALREADY_LISTED_TITLE` and a link `ALREADY_LISTED_LINK_LABEL` -> `ALREADY_LISTED_URL` (new tab, 44 px tap height). No extra Continue button. Only Dancer and/or Organiser ticked: step 1 is pixel-identical to the Roles-once spec.
3. Landing: when the flow ends and the saved roles include Teacher or DJ, apply `signupIntentLanding` (seat from `organiser_home_v1` via `rpcLoose` + `holdsSeatFromOrganiserHome`, capped by a timeout; unknown or failed = keep the destination). Apply it ONLY when the destination is a default one (no `returnTo`, or the plain dancer sign-up default that `landingPathAfterAuth` produces in `AuthCallback`). An explicit returnTo (event, claim link, invite, organiser) always wins. The finished screen's button label and target must agree (`onboardingEndLabel`).
4. Must work after a reload mid-flow and when the person resumes later with saved roles.
5. Explicit px sizes. JSX punctuation as HTML entities or \u escapes. Scope CSS under `.poster-signup` / `data-look="poster"`.

## Failure list (test each)
Seat read fails or times out; storage blocked; returnTo present; Teacher unticked again (box goes); claim matched or unavailable (no box); reload on step 1; flag OFF.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. `src/lib/auth-otp-routing.ts`
2. `src/pages/AuthCallback.tsx`
3. `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
4. `src/modules/dancer-app/screens/onboarding/posterSignup.css`
5. `tests/client/onboardingPosterListed.test.tsx` (new)

Obey the dancer-area isolation guard: if an import you need is not allowed, stop and say so on this issue. No unused exports (knip). No handover files in the branch. Never run `gh api`; read this brief with `git fetch origin brief/signup-poster-s4c && git show FETCH_HEAD:docs/briefs/signup-poster-s4c.md`.

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip, the isolation guard, `perf-budgets.json` ratchet, every other CI step that applies. If you cannot stay inside these files, stop and say so on this issue.
