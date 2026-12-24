# Brief: review fix 1 for PR #3603 (draft go-live, P654)
Brief-version: 2
Branch: claude/draft-golive
Lane: careful. Repo 123constante/bachata-website. Existing PR #3603.
Size: 2 files, about 35 lines

## Goal
On a weekly draft, a class the go-live check refuses is saved to, and removed from, the event, never one date only.

## Read first
`git fetch origin claude/draft-golive && git checkout claude/draft-golive`. Never run `gh api`.
The patch is on this brief's branch: `git show <brief branch FETCH_HEAD>:docs/briefs/draft-golive-fix1.md` (a plain git diff against head 0da93641b).

## Files
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/__tests__/draftPutLive.test.tsx

## Do
1. `git apply` the patch.
2. Run that test file, the p3/v2 tests, `tsc -p tsconfig.app.json` and knip. The patch was never run. Fix what fails, keeping the behaviour above.
3. Commit and push to claude/draft-golive. No other changes, no handover files.

## What main lacks
- changes: a refused weekly class is saved to the event -- grep: classMissing && !!addedIdOf

## Six situations
- Signed out: n/a because the editor is behind sign-in and this PR leaves that unchanged.
- No signal: unchanged, the sheet stays open with the typed input when a save fails.
- Reload or Back: unchanged, nothing new is stored in the page.
- Second save: unchanged, a second Done is ignored while the first runs.
- Account type: unchanged, only people who can edit the event reach it.
- Off or not loaded: unchanged, live events still save to the date.
