# P808: true date words for monthly and picked-date events (Website)

Brief-version: 2

## What main lacks
- changes: one shared date-words helper in whenModel.ts -- grep: dateWords
- changes: the heading for picked-date events -- grep: All dates
- changes: the extra-dates line in the sheet -- grep: These dates you picked also stay on

## Files
- src/modules/organiser/p3/v2/whenModel.ts
- src/modules/organiser/p3/v2/EventShell.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/organiser/p3/v2/WhenIsItSheet.tsx
- src/modules/organiser/p3/v2/__tests__/whenModel.test.ts
- src/modules/organiser/p3/v2/__tests__/whenIsIt.cases.test.tsx

Owner said "Build this" on the picture (2026-12-27). Screen words below are fixed. Do not change them.

## Problem
Organiser editor v2 says "Every Wednesday" / "Weekly on Wednesday" for events that repeat monthly or on picked dates.

## Task (src/modules/organiser/p3/v2/)
Derive the words from `factsOf(ws, today).answer` in `whenModel.ts` (one shared helper there named `dateWords`, used by all callers):

| answer | heading (EventShell `line1`, EditorV2 `title`) | Repeats row and When fact (EveryBody) |
|---|---|---|
| `week` | `Every Wednesday` (unchanged) | unchanged |
| `month` | `2nd and 4th Wednesday` (use `nthWords`) | `2nd and 4th Wednesday of the month` |
| `pick` | `All dates` | `Dates you pick` |
| `null` (team-set pattern) | `All dates` | the sentence `unusual` already holds |

- A one-off, a festival and an ended series with no stored rule keep what they show today.
- A series with an end date keeps its "ends after" wording when `answer` is `week`.
- Find every other caller that prints the weekday as a heading or repeat value. Fix it in the same helper, or name it in the PR.
- Do not reword the helper hints ("Saved for every Wednesday" and similar). List them in the PR as follow-up.

## "When is it?" sheet (WhenIsItSheet.tsx), two new lines
1. Answer "every week" or "monthly", and coming dates exist that were added by hand (`byHand`, not cancelled) and are not in the shown rule dates: below the date grid show `These dates you picked also stay on:`, those dates as read-only chips (same `nb-chip vf-date` class), then `To take one off, choose "I pick the dates".` Verify first that such dates really stay after a save (read the save path); if they do not, leave this line out and report it.
2. Answer "I pick the dates" and more than `MAX_DATES` coming dates are picked: show `You have N dates. You can add more only under 30.` (N = the count) in place of the line "You can have 30 dates to come at most."

Size: 7 files, 150 lines

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the read-only sheet shows new line 1 without the "To take one off" sentence.
- No signal: n/a because this adds words only; the sheet already handles a failed load.
- Reload or Back: n/a because no typed input and no new state.
- Second save: n/a because no save path changes.
- Account type: organiser, team and admin see the same words.
- Off or not loaded: the sheet already waits for every coming date; no flag.

## Do not
No DB change. No new flag. No CSS beyond what the new lines need. Another job books EveryBody.tsx and will rebase on this PR: touch only the label lines there.

## Tests
Unit cases for the helper (week, month, pick, unusual) and one sheet case per new line. Show one failing on the old code.

## PR batching
One branch, one PR, one push. Run the Website typecheck and tests you touch before pushing. Put `[worker-done <ticket>]` on the last commit. Never merge or approve. Stop after the push and report.
