# Organiser tick ends at organiser setup on the poster finish screen (P488, second half)

Brief: `docs/briefs/BRIEF-organiser-first-poster.md` (branch `brief/organiser-first-poster`).
The two code files are copied unchanged from commit `47e78b211`. Against `origin/main`
(`a603c37`) the `OnboardingV3.tsx` diff is only the `organiserFirst` change.

## Inventory: what decides where the finish button goes

`OB` = `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`,
`ROUTE` = `src/lib/auth-otp-routing.ts`, `ACC` = `src/lib/accountRouting.ts`.

| # | Field / state / option | Where | Effect |
|---|---|---|---|
| 1 | `flags.dancerSignupPoster` | `src/lib/featureFlags.ts:375` | Off: no finish screen |
| 2 | `?returnTo=` (bare `/` counts as none) | `OB:229-232`, `modelV3.ts:188` | An explicit returnTo always wins |
| 3 | Onward / onboarding returnTo filtering | `ACC:307` | No safe returnTo: dancer Home |
| 4 | Default destination (no returnTo, or the plain dancer sign-up default) | `OB:199-201` | Only these can be replaced |
| 5 | Saved `buyer_roles` includes `organiser` | `OB:360` | New: organiser setup first, no seat read |
| 6 | Organiser setup path: `organiserSelfServe`, `organiserP3` | `OB:361`, `ROUTE:216-238`, `ROUTE:188` | P3 live: `/account/p3/start`; self-serve only: `/account/o`; off: `/` |
| 7 | Teacher / DJ ticked without Organiser | `OB:362`, `ROUTE:441` | Seat read, then `/account/t` or DJ area (unchanged) |
| 8 | Organiser seat (`organiser_home_v1`), unknown on failure | `OB:159`, `ROUTE:452-464` | Teacher/DJ path only (unchanged) |
| 9 | `done` / `bioOnly` / in-flow mark | `OB:328-333`, `ROUTE:492` | Which visits show the finish screen |
| 10 | Button wording | `PosterSteps.tsx:216-220`, `ACC:310-323` | Names the destination |
| 11 | Public page | `src/pages/AuthCallback.tsx:444-445` | Organiser sign-up gets the same landing this screen now uses |

GAPs:
- Admin app: not readable from this session (GitHub access refused), so not checked.
  The inputs above are all website state.
- Production values of the `VITE_ENABLE_*` flags were not read.

Coverage: 11 of 11 website items checked; admin app 0 (GAP).

## Real data (read-only counts, prod, 2026-12-22)

`account_role_intent`, with organiser ticked: 14 accounts already hold an organiser
seat, 4 do not. `dancer_profiles.buyer_roles`: 315 empty, 61 dancer only, 4 include
organiser. An organiser who already holds a seat and reaches this screen with no
returnTo now goes to `/account/p3/start`; in the browser walk that showed the
"Let's go" page questions.

## Walk

Temporary Playwright spec (not committed), fake Supabase, flags: poster, onboarding V3,
gig poster, self-serve, P3. 390x844 and 320x844, no sideways spill, button 54px high.

| Ticked | Button | Lands |
|---|---|---|
| Organiser; + Teacher; + DJ | Next: find or create your page | `/account/p3/start` |
| Dancer | Go to my Home | `/app/home` |
| Dancer + Teacher | Continue | `/account/t` |

## State (PR #3562)

tsc run on 216e16d: 0 errors (run on c5802e6, the identical tree).

Checks on 216e16d: Unit & Contract Tests, Knip Guard, Synthetic SSR Monitor, Review label
gate (latest run) green. Typecheck, E2E Smoke and the PR-body checks had no run listed.

## Not verified

- Admin app, production flag values, a real phone, the e2e suites.
- Preview URL: not read (Vercel is blocked from this session); see the Vercel comment on the PR.

## Next

1. Paste the description below into PR #3562. This session could not: `gh pr edit` uses
   GraphQL, which is refused, and the task forbids `gh api`. Until then the bot's
   TO FILL lines stay and the PR cannot be merged.
2. Review and merge, then a phone check of an Organiser sign-up.

## PR description

~~~markdown
## Summary
P488, second half: on the poster sign-up finish screen, an Organiser tick (alone or with Teacher/DJ) now sends the button to organiser setup, the same landing /auth/callback gives an organiser sign-up. An explicit returnTo still wins; Dancer and Teacher/DJ without Organiser are unchanged. Both code files are copied unchanged from reviewed commit 47e78b211. Inventory: docs/handover/organiser-first-poster.md.

## Verified on real data
- Shapes surveyed: prod read-only counts. account_role_intent with organiser ticked: 14 accounts hold an organiser seat, 4 do not. dancer_profiles.buyer_roles: 315 empty, 61 dancer only, 4 include organiser.
- Checks run: onboarding tests 200/200, tsc 0 errors, knip no new findings, dancer-area isolation OK, mojibake clean, build OK. CI Unit & Contract Tests and Knip Guard green on 216e16d. Locally, npm run lint (8 of 40 links) and test:unit (19 tests in 6 files) failed on a603c37 with and without this change.
- NOT verified: admin app (no access), production VITE_ENABLE_ flag values, a real signed-in account on a phone, the e2e suites (CI runs them).

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways spill.
- Walked: temporary Playwright walk on a fake backend (poster, onboarding V3, gig poster, self-serve and P3 flags on): finish screen button and landing for Organiser, Organiser with Teacher, Organiser with DJ, Dancer, Teacher; also an organiser who already has a page.
- Not verified: a real phone, and the P3-off landing in a browser.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDrJG9dLfHvb75XJqX
~~~
