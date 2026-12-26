fix(tonight): cards open, the right city and the right night (B1 B2 B3 B6 B7 B8 B11)

Brief: `brief/hunt-w1-tonight` docs/briefs/hunt-w1-tonight.md.

- B1 cards are real links. B2 the city named is the city asked for (`PageCity.querySlug`). B3 loading, no signal, failed and empty are separate states.
- B6 festivals in other cities are left off. B7 a festival day is timed from that day. B8 a night running past midnight stays. B11 "Nearest tonight" skips cancelled and finished.

Cost: `RetryNotice`/`ListSkeleton` from home-map cards adds 2 first-load files and 6.9 KB gzip to `/tonight` (77.6 to 84.5 KB beyond the shell, vs main).
Size: 493 added lines against the brief's 450 (mostly tests).

| CI job (step) | Local result |
| --- | --- |
| unit-tests | 43749 pass, 17 fail in 5 files; the same 17 fail on main |
| hook lint, integrity, legacy tables/RPCs, image widths, entry-point, going RPCs, workflow artifacts, P3 not skipped, mojibake, knip, dancer isolation | pass |
| typecheck (`npm run typecheck`) | pass |
| rpc-typing, wallclock-brand, onboarding doors, P3 refusal, lint:architecture, images | fail with identical output on main |
| perf-budget: build, chunk cycles | pass |
| perf-budget: bundle budget, request count | cannot run (guard cannot parse vite.config.ts; no index.html); no vite.config change here |
| perf-budget: lazy route CSS | fails on CSS files this PR does not touch; not compared with main |
| e2e smoke | 148 pass, 3 fail (ambassador-queue, photo); those specs also fail on main |
| e2e P3 | NOT completed locally (timed out, 6 passed); left to CI |

Known limit: a festival party that STARTS after midnight would be dated a day early. No production row does that today (0 of 23).
Known limit: if the fetch at midnight fails, Try again replaces yesterday's running rows.

## Verified on real data
- Shapes surveyed: London feed, next 120 days, read-only: 421 rows, all clean slugs, 3 cancelled, 23 festival (19 off-city, 13 non-London zone), 60 overnight, 14 ending 00:00, none without coordinates.
- Checks run: new tests red on the unfixed page (12 of 15, plus the guard), green after; table above.
- NOT verified: no live deploy or real phone; bare /tonight with its server loader not walked (no real key locally).

## Phone QA
- Sizes checked: 390x844 and 320 wide, no sideways spill.
- Walked: /city/london-gb/tonight with rows, empty, failed, loading; /city/bristol-gb/tonight empty; mocked feed.
- Not verified: offline in a real browser (covered by a render test), tapping through to an event, Near Me in the browser.

---
## Handover (not part of the PR body)
- PR #3670 is MERGED into main (c00ef96); it holds the whole change (head 813bb21). tsc via `npm run typecheck` on 813bb21: 0 errors.
- The worker could not edit the PR body (`gh pr edit` refused, `gh api` forbidden by the task). The text above is what it should say; paste it into #3670 if you want the record.
- Left: check the live /tonight on a phone (not done), and decide whether +2 first-load files on /tonight is acceptable.
