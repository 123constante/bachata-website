# Handover: five public-page bugs, review-block round 2 (dt_601161d56992)

PR #3625. Code head: fc9da47. tsc run on fc9da47: 0 errors in branch files.

**Still to do:** paste the block below into the PR description. The worker could not edit it
(`gh pr edit` is refused here and the task bans `gh api`). Both body check scripts exit 0 on it.
Preview URL: not read (api.vercel.com is blocked for the worker).
GitHub check results: not read. `/code-review low` run once; its two findings are noted in the body.
The dancer-app edit the brief named was not made, see "Differs from the brief".

## PR body

## Summary
Five public-page bugs (P672 P674 P675 P678 P679) and the review-block fixes.

| Bug | Result | Test |
|---|---|---|
| Running festival vanishes | fixed | festivalsList.upcoming.test.ts |
| Running festival reads "Today" after day one | now "On now" (grid card) | festivalCountdown.test.ts, festivalGridCard.test.tsx |
| Failed read looks empty | fixed, offline too | ProfileEventTimeline.error.test.tsx |
| Typed links with capitals or odd schemes | fixed; djFormat refuses non-web schemes | url.safeExternalHref.test.ts, linkSchemeCapitals.test.ts, TeacherProfileLinks.test.tsx, linkRules.renders.matrix.test.ts |
| Old sign-in return path | fixed | AuthCallbackStashClear.test.tsx |

The old FestivalHub countdown and the old TeacherProfile page are switched off in prod, so those two edits change nothing visitors see.

**Changed tests:** festivalCountdown.test.ts expected "Today" for a start date already past; "On now" is the wanted wording. One row in authCallback.today.test.tsx now expects the stored return path to be cleared.

**Differs from the brief:** the brief names dancer-app/public-page/model.ts, but a PR may not mix dancer-app and shared code (dancer-area-isolation job). The scheme is lower-cased in the shared mapper dancerPublicProfile.ts instead, so the dancer page and DancerProfileGrid labels are right. model.ts keeps its case-sensitive check, which mapped links can no longer trip.

**One side effect of the brief's link rule:** a mistyped scheme such as `https:/site.com` is no longer repaired (main repaired it). Production, read-only: 0 such values in text and JSON link columns. Older and unchanged: `mailto:x@y.com` in a public-page link field still becomes a web link (djFormat now refuses it).

Six situations: signed out same; no signal, reload, second save, account type n/a this round; festival with no end date is one day and is not listed on day two, so never "On now".

## Checks per job (local; GitHub results not readable from the worker)
| Job / step | Result |
|---|---|
| unit tests | 17 fail in 5 network/sandbox files, the same count as main |
| tz legs (New York, Sydney), changed tests | pass |
| React hook lint, typecheck, tsc | pass |
| integrity, legacy tables, legacy rpcs, onboarding write doors, image widths, plan hygiene, artifact policy, P3 specs not skipped, mojibake, knip, dancer-area isolation, unit timing, build | pass |
| rpc-typing, wallclock-brand, p3 refusal reasons, lint:architecture, check:images strict | fail here and on main |
| bundle budget, first-load requests, chunk cycles, lazy route CSS | fail or cannot measure here, on main too |
| e2e smoke | 136 pass, 4 fail (ambassador-queue x3, dancer photo); all 4 also fail on main |
| e2e P3 | 144 pass, 14 fail; the same specs give 14 failures on main |
| lighthouse | skipped for claude/ branches |

## Verified on real data
- Shapes surveyed: production, read-only (first round). 12 public festivals, all multi-day, none without a start or end, none running that day; teacher and dancer links: 65 websites, 49 Instagram, 4 Facebook, no mixed-case scheme.
- Checks run: tsc on fc9da47, 0 errors; full unit suite; every applicable CI step (table above); browser walk of /festivals at 390x844 and 320x844 with a mock database.
- NOT verified: production pages and the Vercel preview (no network route); a real sign-in round trip.
## Phone QA
- Sizes checked: 390x844 and 320x844, local dev server, mock database, poster grid on
- Walked: /festivals with a running festival (On now), one starting today and a future one; nothing spills sideways. Teacher page walked in the first round.
- Not verified: a real phone, the production switches, the preview build
