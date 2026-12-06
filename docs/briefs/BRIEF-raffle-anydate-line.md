# BRIEF: raffle pick screen says "Any night in the next 2 months"

Size: 3 files, 10 lines

Owner 2026-12-06 typed "build this". Winners read the listed dates as the only dates.
The pick screen already offers today to +60 days, so the line is true now. Look-only, no switch.

## Build
1. `src/modules/raffle-win/pick/pickCopy.ts`: add `export const PICK_WINDOW = 'Any night in the next 2 months';`
2. `src/modules/raffle-win/pick/PickScreen.tsx`: directly under the `<h1>{PICK_TITLE}</h1>`, add
   `<p className="text-[13.5px] opacity-70">{PICK_WINDOW}</p>`.
   Show it whatever `flags.raffleWinCopyV2` says. Change nothing else.
3. `src/modules/raffle-win/pick/__tests__/pick.test.tsx`: in the "static copy" test, expect the new line.

## Check
Run the raffle-win unit tests and the type check. `tests/e2e/raffle-v3-walk.spec.ts` checks the pick screen
(`SUB_PICK`): if it asserts text that this line breaks, fix the spec in the same PR.

Open the PR. Do not merge or approve.
