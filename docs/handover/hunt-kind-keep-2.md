# Handover: hunt-kind-keep-2 (B80 + P761), PR #3706

- Done: the brief's patch, two fixes on top (below), tests, local gates, browser walk. tsc run on c7fed5d23: 0 errors in branch files (this later commit adds only this file).
- Left: the PR description still holds the bot's TO FILL lines, so its description checks stay red. `gh pr edit` is refused in cloud sessions and the ticket bans `gh api`. Paste everything below the line into PR #3706; both body checkers exit 0 on it. Add the preview URL (not readable from here).
- CI results on GitHub were not read, for the same reason.
- The repo's git hooks did not run in this sandbox (the files are not executable, so git ignores them); `--no-verify` was not used. No separate /code-review round was run.

---

## Summary
Bug hunt B80 + P761.

- **Changing the kind of night keeps what was typed**, on the same draft (it used to start a blank form and leave a stray draft).
- **Back and the phone back on a saved draft save everything**, like Cancel: sessions, extra dates and an unsent flyer. If something blocks the save, the sheet says the draft is saved and only the last changes would be lost.

Three things changed from the patch in the brief:

1. **Overlapping saves.** On a slow signal the old form's last save could meet the new form's first one (`version_conflict`), which left the draft on the old kind. The new form now waits for that save, 10 seconds at most. Kinds cannot be picked while Back is saving. Both new tests failed on the brief's patch.
2. **Organisers never delete dates (owner answer 20).** The patch deleted the old date when one date became weekly, and `moveNotRemove.matrix.test.ts` caught it. It now moves the old date onto the new first date, before the repeat rule is sent. That test is unchanged.
3. **Size.** The additions put the PR slightly over the brief's 470 lines, in the same 10 files.

By design (from the brief's patch): a draft whose Save stopped half way keeps its kind, because its dates may already be on the server.

## Verified
- `admin_collapse_series_to_one_off_p5`: arguments match the generated types (`p_envelope` only) and the live function, read only: kind `series.collapse_to_one_off`, payload exactly `survivor_occurrence_id`, open to the event's organiser, and it sets the event to one date itself.
- `occurrence.move_date`: the live function was read the same way.
- tsc run on c7fed5d: 0 errors in branch files (`tsconfig.app.json` after typegen; the root `tsconfig.json` holds no files, so `tsc -p .` checks nothing).

| Check | Result |
|---|---|
| test:unit | 44065 passed, 17 failed in 5 files: 4 live-database contract files and `integrityCouldNotRun`. The same 5 files give 17 failures on main in this sandbox |
| lint | 8 links red, output identical on main; eslint on the changed files is clean |
| knip, dancer-area isolation, mojibake, integrity, legacy tables and RPCs | pass |
| build, chunk-cycles | pass |
| bundle-budget, first-load-requests, lazy-route-css | red in files this PR does not touch; not re-run on main today |
| e2e walk-p3-create-kinds | 4 passed |

## Not verified
- The collapse and the date move have never run against the real database from this screen, only against stand-ins written from the live functions.
- A signed-in walk on the live site or the Vercel preview, and the rest of the e2e suite.

## Verified on real data
- Shapes surveyed: read-only counts on production events by status, format, repeat rule and number of dates (29 shapes). Drafts today: 2 one-date with 1 date, 2 repeating with a rule and many dates, 1 repeating with no rule and 1 date, 1 festival.
- Checks run: the create-flow tests (950 pass), table tests for kind changes, slow-signal tests, and a browser walk at 390x844 and 320x640 with a mocked server.
- NOT verified: the two server commands above on a real draft.

## Phone QA
- Sizes checked: 390x844 and 320x640. Nothing spills sideways.
- Walked: weekly to one date, and one date to weekly with a new date. Name and date kept, one draft only, no refused save, then Back saved it and landed on My events.
- Not verified: a real phone; the phone back button and a slow signal are covered by unit tests only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBJbyiXg2jbhNrpLSC
