# BRIEF: Profile tap, fix 3 test type errors (website#3657)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/profile-tap-mockup
Fix-of: #3657
Size: 1 file, 5 lines

Read this brief with `git fetch origin brief/profile-tap-mockup && git show FETCH_HEAD:docs/briefs/BRIEF-profile-tap-types.md`. Never run `gh api`.
Start from the branch head (9278ea62c or later). Do not branch from main.

## Aim
The typecheck ratchet reports 3 new errors (TS2344, TS2345) in the test file below, which blocks the merge.
Cause: the repo runs vitest 1.6, where the generics are `vi.fn<Args, Return>`, not `vi.fn<FunctionType>`.

## What main lacks
- changes: type-correct mocks in the profile tap test -- grep: homeCodeFirst

## Files
- src/modules/dancer-app/gate/__tests__/homeCodeFirst.test.tsx

## What to build
- Line 12: `vi.fn<[], Promise<unknown>>()`
- Line 72: `vi.fn<[], Promise<{ default: () => null }>>()`
Change types only; keep behaviour and CRLF. If another error remains in this file, fix it the same way, with no `any` and no `@ts-ignore`.
Run `npm run typecheck` (no error in this file), then this test file, then the lint chain. Push.

## Six situations
- Signed out: n/a, test types only.
- No signal: n/a, test types only.
- Reload or back: n/a, test types only.
- Second save: n/a, nothing is saved.
- Account type: n/a, test types only.
- Off or not loaded: n/a, test types only.
