# BRIEF: finish the short join (second job)

Brief-version: 2
Size: 15 files, 1200 lines

Repo: 123constante/bachata-website. Branch: `claude/short-join-draw`, PR #3867. Do NOT run `gh api` or `gh pr`.
Start: fetch origin main and the branch, merge `origin/main`. Read `docs/handover/short-join-build.md` on the branch and the first brief (`git fetch origin brief/short-join-draw; git show FETCH_HEAD:docs/briefs/BRIEF-short-join-build.md`).

## What main lacks
- changes: green tests for the short join -- grep: alreadyListedMarkKey
- changes: unused partner groups removed -- grep: PARTNER_GROUPS

## What to do
The build is done (see the handover "Done"). Finish its "Left, in this order" items 1 to 8, except the PR title and body (the orchestrator writes it).
- 94 red tests walk the old nine steps. Look at each: a real fault gets fixed in the code; an old expectation is rewritten to cover the same behaviour where it lives now. Never delete or skip one. List in the handover every real fault found, and where each removed case is now covered.
- Isolation check: the drawing's `prototype/short-join` and `countryMark.tsx` must pass `check:dancer-area-isolation` the way other prototypes and seams do.
- WhatsApp for new DJs and organisers: build nothing, it waits on the owner.
- Keep the worker's sign-in decision (`askSkips` unchanged).
- Drawn screens keep their markup and CSS.
- Size over 15 files is expected for test files; push in slices.

## Files
- tests/client/*onboarding*, src/modules/dancer-app/screens/onboarding/__tests__/*, src/pages/*FinishProfile* tests
- src/modules/setup-profile/moreQuestionData.ts, posterDraft.ts
- scripts/dancer-area-isolation-allowlist.json
- tests/e2e/dancer-app/*, tests/e2e/dancer-home/*

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: /app/welcome goes to /auth and comes back to the same place.
- No signal: typed or picked answer stays; failed list read shows Try again.
- Reload or Back: previous question, typed input kept, including inside the partner detail screen.
- Second save: busy lock; an unchanged answer is not sent again; a failed quiet role save is retried.
- Account type: dancer, teacher, DJ, organiser and intent with no role granted each get the right questions.
- Off or not loaded: lazy chunk failure shows the standard screen; journey off still asks teachers the required answers.

## Before the last push
unit tests, tsc (0 errors), `npm run lint`, `npm run check:integrity`, knip, dancer-area isolation, the onboarding e2e specs, `npm run build` with bundle budgets. Walk locally at 390x844 and 320 if you can, and say what you did not.
