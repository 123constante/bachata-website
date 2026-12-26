# Handover: hunt-w1-venue (PR #3671, ticket dt_27457bc162aa)

**Done:** B12, B14, B15. **Left:** paste the PR description below into PR #3671
(the worker could not edit it: `gh pr edit` is refused from cloud sessions and the
ticket bans `gh api`); read CI results; owner phone check.

Code commit: ece3dc8. tsc run on ece3dc8: 0 errors in branch files.

---

## PR description (paste as is)

fix(venue): See all opens the events; a failed read is not "not found"

- B12: "See all" now shows every upcoming date (was: a toast only; also a hidden cut at 12).
- B14: a failed events read says "Couldn't load what's on" with Try again. "No upcoming events listed" shows only after a successful, unfiltered, empty read.
- B15: a failed venue read is a 500 / Try again, not a 404 "Venue not found".
- Remaining gap, not in this job: B64, `useEntitySlugOrId` still swallows a failed slug lookup to null, which shows "Venue not found".
- Size: 8 files, 326 insertions, 21 deletions. Over the brief's 300-line cap; the excess is tests.
- Review: one `/code-review low` round. Its one finding (a bad uuid would now 500) does not apply: both callers pass only a valid uuid or a resolved row id.
- Preview URL: not captured (api.vercel.com is blocked from the worker); see the Vercel comment on the PR.

### Checks per CI job (run locally)

| Job / step | Result |
|---|---|
| typecheck: tsc | pass |
| typecheck: rpc-typing, wallclock-brand | fail, same on main |
| unit-tests: test:unit | 43731 pass, 17 fail: 12 live-DB contract tests (no keys in sandbox), 5 integrityCouldNotRun (same on main) |
| unit-tests: hook lint, dancer-area isolation | pass |
| knip | pass |
| architecture-guard: legacy-tables, legacy-program-rpcs, image-widths, artifact policy, p3-specs-not-skipped, entry-point, going-legacy-rpcs, mojibake, images | pass |
| architecture-guard: onboarding-write-doors, p3-refusal-reasons, lint:architecture, images with AUDIT_STRICT=1 | fail, same exit code on main |
| check:integrity | pass |
| build | pass |
| perf-budget: bundle budget | could not run here (guard cannot read `vite.config.ts`, a file this PR does not touch) |
| e2e-smoke and other preview-based jobs | not run locally |

## Verified on real data
- Shapes surveyed: production, read-only counts, next 60 days: 28 venues with dates, 19 with more than 3, 4 with more than 12, max 26 rows, 23 with a repeating event.
- Checks run: new tests red before the fix, then green (service, loader, list, page load states); browser walk on the busiest venue with production reads, events call blocked then restored; local CI steps in the table above.
- NOT verified: a real server-side 500 on a deployed preview; true offline on a phone; a venue with opening hours in the browser (tests only); CI results on the PR.

## Phone QA
- Sizes checked: 390x844 and 320x700
- Walked: /venue-entity for the busiest venue: events blocked shows Try again (96x44) and no false sentence; restored, 3 rows, See all gives 26 rows; reload collapses to 3; no sideways overflow.
- Not verified: a physical phone; images (media host blocked in the sandbox); the failed venue-read screen in a browser (tests only).
