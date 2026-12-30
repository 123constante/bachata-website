# Brief: test(flyer-inbox): list the share test files as static public files
Brief-version: 2
Branch: feat/share-test
Lane: normal, Sonnet. Repo 123constante/bachata-website. PR #3933 is already open; push to the same branch, open no new PR.
Size: 1 file, 3 lines
Design: none (db/docs/ci)

## Goal
PR #3933 is red on one pinned test. Add the three new public files to its list.

## What main lacks
- extends: STATIC_FILES lacks the share-test entries -- grep: share-test/index.html

## Files
- app/catchallGate.test.ts

## What to build
Add "/share-test/app.webmanifest", "/share-test/index.html", "/share-test/sw.js" to STATIC_FILES, before "/site.webmanifest". The preview check the test comment asks for is done by the orchestrator, not by you. Change nothing else.

## Do NOT touch
Any other file.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because test-only change
- No signal: n/a because test-only change
- Reload or Back: n/a because test-only change
- Second save: n/a because test-only change
- Account type: n/a because test-only change
- Off or not loaded: n/a because test-only change

## Done when
`npx vitest run app/catchallGate.test.ts` passes; one push; last commit subject ends with the [worker-done ...] marker. Tests-only change: delete the Phone QA section.
