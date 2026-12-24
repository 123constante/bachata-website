# WEBSITE: draft editor follow-ups (class end time optional, P656)

Brief-version: 2

Read this brief with `git fetch origin brief/draft-followups && git show FETCH_HEAD:docs/briefs/BRIEF-draft-followups.md`. Never run `gh api`.

Files: `src/modules/organiser/p3/v2/SessionSheetV2.tsx`, `NightBody.tsx` and their tests. No layout or design change. No switch.

1. End time is optional for a class or party. The server already accepts it (`organiser_new_rules_on_v1()` is true). Today `timesProblem` and NightBody's time check demand an end. Start stays required. End equal to start, or end before start from 06:00 on, stays a problem.
   - Trace it: the save command sends an empty end correctly (null, not ""), reopening the class keeps it empty, and the public event page and other readers of the class show no broken time. Fix what you find, or report it if it is outside these files.
2. P656a: a date-only class moved to the event loses its room and orphans a pending teacher invite (`programmeWith` / `saveToEvent`). Keep the room and the invite; if the server cannot, report why.
3. P656b: a one-off draft hides date overrides or skips on stored classes (`oneOffDraftRows`). Show what is stored.

Each fix gets a test that fails on the old code. Saving an untouched record sends no command. Typed input is never lost on an error.
Run tests, lint and the CI checks most likely to fail before the last push. One PR. Say "Not verified" for anything you could not check.

Size: 6 files, 300 lines

## Six situations
- Signed out: n/a because the editor is behind the organiser gate, unchanged
- No signal: a failed save keeps the typed class, as today; do not change that
- Reload or Back: saved class reopens with the end still empty
- Second save: saving again with nothing changed sends no command
- Account type: owner or manager, as today
- Off or not loaded: n/a because no switch and no new data load

## What main lacks
- A class sheet that saves a class with no end time. -- grep: timesProblem
- A date-only class moved to the event keeping its room and teacher invite. -- grep: programmeWith
- A one-off draft showing stored date overrides and skips. -- grep: oneOffDraftRows

## Files
- src/modules/organiser/p3/v2/SessionSheetV2.tsx
- src/modules/organiser/p3/v2/NightBody.tsx
