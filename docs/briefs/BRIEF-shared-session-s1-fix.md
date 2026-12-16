# BRIEF: fix review r1 findings on PR 3326 (shared session cookie adapter, slice 1, flag off, not wired)
Brief-version: 2
Branch: claude/shared-session-s1
Lane: careful, Opus. Repo 123constante/bachata-website. One PR (existing PR 3326: push to its branch, no new PR). Context cap 30%.
Size: 2 files, 120 lines
Design: none (no screen change)

## Goal
Independent deep review docs/review/3326-r1.md (branch origin/claude/review-3326-r1) returned BLOCK on head dee074e5d: two sign-in journeys break once wired. Fix B1, S2, S3 (second bullet), S4 in src/lib/sharedSessionStorage.ts, each with a test. The adapter stays unwired and the switch stays off.

## What main lacks
- B1 fix: getItem bc_out branch clears the held refresh token -- grep: heldRefreshToken = null
- S2 shape check: readSharedSession requires an object with string refresh_token -- grep: typeof parsed.refresh_token
- S4 smaller ceiling -- grep: MAX_CHUNKS = 2

## Files
- src/lib/sharedSessionStorage.ts (edit)
- src/lib/__tests__/sharedSessionStorage.test.ts (edit)

## What to build
1. B1 (review :263-283): in the getItem branch that sees bc_out set, set heldRefreshToken = null (and still delete the local copy). Add test: two tabs signed in r1; tab A removeItem (bc_out=1); tab B getItem returns null; tab B setItem(r2) then getItem returns r2, bc_out cleared, bc_sess cookie present.
2. S2 (review :203-206): readSharedSession treats a cookie as garbage (delete all bc_sess*, return null) unless the parsed JSON is an object whose refresh_token is a non-empty string. Test: cookie value 123 and "{}" -> getItem returns null, good www localStorage session is NOT deleted (migrates back to cookie).
3. S3 second bullet (review :230-232): when the write read-back is TORN (another writer), return false and delete nothing. Test with a hand-built torn jar.
4. S4: MAX_CHUNKS = 2. Update the test that used the old ceiling so a 3-chunk session is refused and stays in localStorage only; the 3824-byte real-shape test must still pass.
5. Do NOT fix B2 or S1 here: they need markSignedOut() on explicit sign-out, which is slice 2. Touch no third file.
6. Run: npx vitest run src/lib/__tests__/sharedSessionStorage.test.ts ; npx tsc --noEmit -p . ; npm run check:mojibake. All green. ASCII only in the new code.

## Do NOT touch
Any file not under Files. No wiring (client.ts, useAuth untouched). No switch change. Never merge or approve.

## Done when
Tests above green, pushed to claude/shared-session-s1 (same branch, same PR). Commit subject ends "[worker-done <ticket>]". Stop after the push and report the new head sha.
