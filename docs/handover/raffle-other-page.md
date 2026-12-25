# Handover: raffle screen finds the event on any of the organiser's pages

PR #3632, branch `claude/raffle-link-other-page`, code commit `a14aa287474499e2bb6e6336ed1ea845f74774d6`.

- tsc run on a14aa287474499e2bb6e6336ed1ea845f74774d6: 0 errors in branch files.
- Code review (low): one older behaviour, left as the brief asks. If the home read fails with no data, the screen still says there is no event coming up.
- Left to do: the PR description is still the bot's placeholder, so the two body checks stay pending. The session could not edit it (`gh pr edit` is refused and the task forbids `gh api`). Paste everything below the line into PR #3632.

---

## Summary
An organiser with two or more pages who opened an event's Raffle link while another page was selected saw "There is no event coming up". The screen now looks for the event on all the organiser's pages. The selected page does not change. While home is loading it shows the loading block.

Same pattern, not changed (outside the brief's files): `R4Night.tsx` also takes its raffle night from the selected page's rows only (`useEventChoice().rows`).

Brief: `docs/briefs/raffle-other-page.md` on `brief/raffle-link-other-page`.

## CI steps run locally (on a14aa28)
| Job | Result |
|---|---|
| typecheck: tsc | 0 errors |
| typecheck: rpc-typing, wallclock-brand | fail, also fail on main |
| unit: test:unit | 1692 files pass, 5 fail (17 tests: live-DB contracts with no key, integrityCouldNotRun); the same 5 files / 17 tests fail on main |
| unit: EdgeTtl pass, hook-lint, dancer-area-isolation | pass |
| knip | pass |
| integrity: check-integrity, legacy tables/RPCs, write doors, image widths, mojibake, workflow artifact, p3 specs not skipped, entry point, going RPCs | pass |
| integrity: lint:architecture, check:images | fail, also fail on main |
| integrity: p3-refusal-reasons | cannot run here (exit 2), same on main |
| perf-budget: build | pass |
| perf-budget: bundle-budget, first-load-requests, chunk-cycles, lazy-route-css | fail, same exit codes on main |
| perf-budget: doc-weight, lighthouse | not run (need a preview deploy) |
| phone-qa: build-smoke | started, stopped at 66 of 73 by a 9 minute limit, with several failures (auth consent, account edges, dancer-app routing, organiser M14 journeys; external hosts are blocked here); not compared with main |
| phone-qa: phone suite, auto walk | not run |

## Verified on real data
- Shapes surveyed: read-only counts in prod: 25 organiser accounts run 1 page, 2 run 2 or more; for those, 76 live event-to-account links are spread as 68 on one own page and 8 on two or more (also 6 draft, 3 paused, 42 ended).
- Checks run: new raffleOtherPage test (both looks; one page, two pages with the event on the unselected one, home loading), 4 of its 6 cases fail on the old code; CI table above; browser walk at 390x844 and 320 wide over mocked data.
- NOT verified: not opened with a real two-page account or on a physical phone; no preview deploy (claude/ branches get none).

## Phone QA
- Sizes checked: 390x844, 320x844
- Walked: Raffle link for an event of the unselected page (two pages), then reload; the night shows and nothing spills sideways.
- Not verified: old look in a browser (unit test only); slow or no signal; a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEZV1gpv7eQoQTnhfr
