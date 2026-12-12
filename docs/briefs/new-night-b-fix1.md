# Fix round 1 for website#3062 (New event sheets, part B)

Size: 5 files, 250 lines
Repo 123constante/bachata-website. Work ON the existing PR branch `claude/new-night-b` (head 38d5f8ee). Do not open a new PR or branch: add commits to that branch. Flag `organiserMatchCreate` stays off.

Never run `gh api`. Read other branches with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.
Review to fix: branch `claude/review-3062-r1`, `docs/review/3062-r1.md`. Original brief and specs: branch `brief/new-night-b`, `docs/briefs/new-night-b.md` and `docs/briefs/new-night/sheet-*.json`.

All files under `src/modules/organiser/p3/new/`: `newNightSheets.tsx`, `sheetsNameDate.tsx`, `sheetsB.css`, `__tests__/newNightSheetsB.test.tsx`, plus one of `NewNightPage.tsx` / `CreateStepsV2.tsx` for fix 2. If a fix truly needs another file, change it and say why in the PR body.

## Fixes (each gets a test that fails before the fix)
1. Description full sheet: the `x` button SAVES, exactly like Done (mockup `data-x="done"`). Escape on this sheet saves too. Replace the test that locks in "Close discards" for Description. Name and When keep discarding.
2. Changing the When type then reloading must keep everything typed. Today `bootDraft` (`CreateStepsV2.tsx` line 49) keeps a stored draft only when `stored.kind` equals the route kind, so the draft is replaced by a blank one. A stored draft of a DIFFERENT new event opened from the start screen must still not be resurrected under the wrong kind. Do not change what the flag-off wizard does. Test: change type, remount, name and description still there.
3. Changing the type AFTER the early create: the next send must carry the new format and repeat rule to the server row. Trace `useCreateSave` (field sync and Save). Add a test on the sent command. If the server cannot take a format change on an existing draft, do not guess: stop and write that in the PR body.
4. Switching type must not keep the old type's sessions: when `d.sessions` are still the old type's untouched blank sessions, reset them to the new type's blank ones (a blank draft switched to weekly stays `isUntouched`). Sessions the person changed are kept.
5. Description textarea `line-height: 24px`.
6. Sheet dialog `aria-label` = visible title: "Name", "When", "Description".

Keep the 44px minimum tap targets (review finding 5): do not shrink to 40px.
The monthly "by weekday / by day" choice is a later part: do not add it.

## Rules
HTML entities in JSX. px sizes. Push early (one checkpoint push, then the final push). Keep the PR body from the template; fill any "TO FILL" section honestly, including "Verified on real data" and "Not verified"; both PR body check scripts exit 0. After the final push check the SHA on GitHub with `git ls-remote origin claude/new-night-b`.
