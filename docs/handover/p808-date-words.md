# P808 date words: handover

Branch `feat/when-date-words`, code commit `e004012`. **The PR is not open**: `gh pr create` is refused in cloud sessions (GraphQL) and the task forbids `gh api`.

## Left to do
1. Open the PR to `main`, title `feat(organiser): true date words for monthly and picked-date events (P808)`, body below (both PR body checks exit 0 on it). Add the preview URL.
2. Watch CI.

## Gates run on e004012
- `npm run test:unit`: 45446 passed, 17 failed, 27 skipped. The 5 failing files are `eventViewCompat`, `latestEvents`, `occurrenceProgram`, `publicEventPageLineup` (contract tests, no live database here) and `integrityCouldNotRun`. None touches a file in this branch. Not re-run on `main`.
- tsc run on e004012: 0 errors in branch files.
- Passed: knip, dancer-area isolation, mojibake and its self-test, legacy-tables, legacy-program-rpcs, plan-hygiene self-test.
- `lint:architecture` and `check:images` (strict) are red here and on `main`.
- eslint on the five source files: 7 errors, 4 warnings, the same count as `main`.
- Not run: `test:e2e`, `test:e2e:p3`, preview check.
- `/code-review low`: two findings. The `onceShape` one cannot happen (`once` is only one-off or festival). The `ended_on` one follows the brief and is named in the PR body.

## PR body

## What changed
Organiser editor v2 no longer says "Every Wednesday" for events that repeat monthly or on picked dates. One helper, `dateWords` in `whenModel.ts`, gives the heading (`EventShell`, `EditorV2`) and the Repeats row and When fact (`EveryBody`):

| answer | heading | Repeats row / When fact |
|---|---|---|
| week | Every Wednesday (unchanged) | unchanged |
| month | 2nd and 4th Wednesday | 2nd and 4th Wednesday of the month |
| picked dates | All dates | Dates you pick |
| team-set pattern | All dates | the pattern sentence |

"When is it?" sheet: hand-added dates are listed under the date grid ("These dates you picked also stay on:"), and over 30 picked dates says how many. Hand-added dates do stay after a save: checked read-only on prod (`_occurrence_is_curated_v1` spares `added_by_hand` from the rule-change prune).

## Choices to check
- `nthWords` returns "second and fourth", but the fixed screen words are "2nd and 4th", so it now takes an optional word list.
- A plain weekly rule with a last date reads as `answer === null` in `factsOf`. `dateWords` treats it as weekly, so it keeps its "Every Wednesday" and "ends after" words.
- A monthly or picked series that also has a stored `ended_on` shows the new words without "ends after" (the brief keeps that wording for weekly only).

## Changed tests
- `r8Screens` and `everyStatusWords`: a live series with no rule is now "Dates you pick" (was "Repeats on custom dates"), which is what the brief asks.
- `editorV2.shell` and `matchEventShell`: their weekly fixtures had no rule at all. They now carry a weekly rule; the assertions are unchanged.

## Follow-up (not reworded)
Hints that still name the weekday for every series: "Saved for every <day>", "What dancers see every <day>", "Photos and videos dancers see every <day>", "The name is the same for every <day>", "This is the price for every <day>", "Change tickets for every <day>", "Live now for every <day>", "This event goes back to the same as every <day>".
The "Every <day>" paused card line, raffle cadence and new-event screens read their own rule or dates and are unchanged.

## Verified on real data
- Shapes surveyed: event_series_p5 by status, format, rule mode, monthly kind and end kind (counts only, read-only); the rule-change and curation functions.
- Checks run: vitest for the editor folder (1944 passed), new tests fail on the old code (11), tsc 0 errors, browser walk at 390x844 and 320 with a fake backend for monthly, picked, hand-added and over-30 shapes.
- NOT verified: a real save on production; the signed-in live site; the team-set pattern screen in a browser (unit tested only).

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: event page "every" tab and the When is it? sheet for monthly, picked dates, monthly with hand-added dates, and 32 picked dates; no sideways spill.
- Not verified: a real phone; the read-only sheet in a browser (unit tested only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEq7bzDMUZzUmnXcCd
