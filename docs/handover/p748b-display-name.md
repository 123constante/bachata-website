# P748 job 2 handover (PR #3682)

The worker could not edit the PR description (`gh pr edit` is refused and `gh api` is banned by the task).
**Paste the block below into PR #3682's description.** Until then both body checks show PENDING.

## Not done: two dancer-app changes (separate PR needed)

`check:dancer-area-isolation` (CI job `dancer-area-isolation`) refuses dancer-app files mixed with other code,
so brief items 3 and 4 are NOT in this PR:

- `src/modules/dancer-app/screens/home/homeModel.ts`: Home preview name uses `ownPublicName`.
- `src/modules/dancer-app/api/publicName.ts`: hidden surname cuts the display name only when it holds part of the surname.

Both are written and tested in commit `63f3eca` on this branch. To make the follow-up PR, from a new branch off main:
`git checkout 63f3eca -- src/modules/dancer-app/api src/modules/dancer-app/screens/home`
(check that main has not changed those files first). Note: the database uses `unaccent`, which also folds
letters such as &oslash; and &#322;; the NFD rule in the brief does not.

## PR description (paste)

fix(names): display name wins in the remaining name readers (P748 job 2)

The organiser teacher picker, the team sheet, the DJ world (only when there is no DJ name) and the teacher
share card now show the typed display name, else first name + surname.
`personPublicName.ts` is now import-free so `middleware.ts` can bundle it at the edge.

Not edited on purpose: `CommunitySpotlight.tsx` (raw table read; adding display_name could expose a hidden
surname) and `organiser/dates/peoplePicker.ts` (already uses display_name for teachers).

**Not in this PR:** the Home preview card and the hidden-surname rule in `dancer-app` (brief items 3 and 4);
the dancer-area isolation guard refuses the mix. See `docs/handover/p748b-display-name.md`.

Pre-existing, not changed: the team sheet reads the raw table without checking `hide_surname_publicly`
(organiser-only screen).

| CI step run locally | Result |
|---|---|
| unit tests (`npm run test:unit`) | 17 failures in 5 files none of which this PR touches: 4 live-database contract files ("Invalid API key" here) and `integrityCouldNotRun.test.ts` |
| typecheck (`npm run typecheck`, plus changed test files) | pass |
| build | pass |
| knip | pass, 538 = baseline |
| dancer-area isolation | pass |
| mojibake, integrity, BOM | pass |
| lint chain | 8 of 40 links red, the same 8 as main |
| check:images (strict) | exit 1, same on main |
| e2e smoke, perf budget, preview jobs | not run here |

## Verified on real data
- Shapes surveyed: 325 live profiles; 97 with a display name, 57 differing from first + surname; 4 hide their surname (3 with a display name); 5 multi-part surnames; 12 of 27 DJ rows with no DJ name. Live definitions of the four name functions read.
- Checks run: unit tests for each changed reader, typecheck, build, the guards in the table above, browser walk of one live DJ page at 390x844 and 320.
- NOT verified: teacher picker, team sheet and teacher share card against live data (signed-in or bot-only); Vercel edge bundle of middleware (read the Vercel check on the PR).

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: live DJ page with no DJ name on a local dev server (signed out); no sideways overflow
- Not verified: organiser teacher picker and team sheet in a browser (need an organiser sign-in); a real phone; the Vercel preview

Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiETSsWWXWi3SqwDUbD
