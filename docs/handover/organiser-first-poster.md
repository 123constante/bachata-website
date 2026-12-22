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

## Next

Review and merge the PR, then a phone check of an Organiser sign-up.
