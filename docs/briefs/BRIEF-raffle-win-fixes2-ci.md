# raffle-win-fixes2: make CI green (PR #3231)

Branch `claude/raffle-win-fixes2` (PR #3231, head 188b270). Work on that branch and push to it. No new PR. No behaviour or look change.

## Two red causes

1. `tests/client/dancerAppReviewFixes.test.ts` "S8: no raw Unicode punctuation in the module source" fails on
   `src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx` (raw right single quotes, around lines 74 and 89).
   Fix: replace every raw Unicode punctuation character in that file with its `’` style escape. In test titles and
   string literals the runtime value must stay identical.
2. `npm run check:dancer-area-isolation` rule (a): `src/modules/raffle-win/screens/StatusScreen.tsx` is changed but is not a seam.
   The change is needed (raffle claim status pages, problems P455/P456). The orchestrator has decided to add it as a seam:
   in `scripts/dancer-area-isolation-allowlist.json` add that exact path to `seams`, with a `seamNotes` entry in the same
   style as the existing `raffle-win/profile/LanguagesStep.tsx` one: "raffle winner status pages share the raffleWinFixes2 switch with the dancer home card".

Do not touch anything else. Do not edit the guard script or the protected list.

## Prove

- `npx vitest run tests/client/dancerAppReviewFixes.test.ts src/modules/dancer-app/screens/home`
- `npm run check:dancer-area-isolation`
- `unit (Europe/London, full)` and `unit-shard 1/4` failed on this head: after pushing, check that all PR checks are green. If another
  test fails, report it in the worker-done note with the exact line. Do not edit a test to make it pass unless it is the file in cause 1.

Max 2 files.

Size: 2 files, 20 lines
Design: none (db/docs/ci)
