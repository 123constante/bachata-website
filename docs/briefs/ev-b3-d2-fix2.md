# ev-b3 D2 fix2 (website PR 3162, branch claude/ev-b3-d2)

Size: 2 files, 5 lines

CI `unit-shard 1/4` is red: `consistency.matrix.test.tsx` refuses raw Unicode punctuation.
`src/modules/organiser/p3/v2/NightChanged.tsx` has `'Undoing…'`; write it as `'Undoing…'`
(in JSX text use `&hellip;`). Check the other files this branch changes for raw … ’ ‘ “ ” — and fix
the same way. Screen text must not change.

## Check
Run `npx vitest run consistency.matrix` and the nightChanged test.
