# face-photo3 clear: review fix (PR #3785)

Brief: docs/briefs/BRIEF-face-photo3-clear-fix.md (branch brief/face-photo3-clear-fix).

## Done
- Directory and community faces draw the initial only when no photo works.
- Event-page avatar keeps its surface background under a photo.
- PersonFlow semicolon moved out of the comment.
- Tests: WebP cut-out uploads as image/webp; letter returns when a photo errors.
- One community test assertion changed: it expected the initial under a working
  photo, which is the behaviour the brief removes.

## Verified (code at 70bc860)
- tsc (npx tsc -p . and -p tsconfig.app.json): 0 errors in branch files.
- knip, dancer-area isolation, mojibake: pass.
- npm run lint: 8 of 40 links fail, the same 8 as origin/main (6b07083c2a).
- eslint on touched files: 2 errors in PeopleStack.tsx, on lines this branch does not change.
- code-review (low): no findings.
- Browser, 390 and 320 wide, live public data, photos replaced by a see-through
  stand-in (the media host is blocked in the sandbox): London teachers and
  /dancers (community flag on) show no letter with a photo, nothing spills sideways.
  With the media host blocked, teacher faces show the letter.

## Tests that did not pass here
- Full unit run: 17 failures in 5 files with this sandbox's stale Supabase key.
  Re-running tests/ with the current anon key left 5 failures, all in
  tests/integrityCouldNotRun.test.ts (not touched by this branch; not run on main).

## Not verified
- Event-page avatar in a browser (the events sampled drew none).
- Real Safari PNG cut-out on an iPhone.
- PR checks and the Vercel preview: not readable from this session.
- PR #3785 body not updated (no way to edit it from this session); its line saying
  initials-behind-photo screens were not checked is now out of date.
