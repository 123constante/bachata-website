# BRIEF S2.1 fix: typecheck ratchet red on StateKit.test.tsx

Branch: claude/organiser-s2-1-states-kit (SAME branch as PR #2962, add ONE new commit, do not force-push, do not open a new PR). Model: sonnet. Kind: ui (test-only).

Size: 1 file, 4 lines

## Why
Dell typecheck ratchet parks the merge: two new errors TS2322 `Type 'VitestUtils' is not assignable to type 'Awaitable<HookCleanupCallback>'` and `... 'Awaitable<void>'` in `src/modules/organiser/ui/__tests__/StateKit.test.tsx`. Cause: lines 45-46 use expression-bodied arrows that return `vi`:
```
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
```
## Do
Change both to block bodies that return nothing:
```
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
```
Check line 8 `afterEach(cleanup);` and any other hook in the file for the same problem. Run `npx tsc --noEmit -p .` (0 errors in that file) and `npx vitest run src/modules/organiser/ui` (14 pass). Touch no other file.

## Done
One new commit on the branch, pushed. PR body untouched.
