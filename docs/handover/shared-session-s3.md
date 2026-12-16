# Handover: shared session slice 3 (race proof + sign-in marker), switch OFF

Ticket dt_08377a7674d7. Branch `claude/shared-session-s3`. Brief: `brief/shared-session-s3:docs/briefs/BRIEF-shared-session-s3-lock-marker.md` (sha 99af5aab).
No race case needed a fix and none is `it.fails`. No lock option, no cookie mutex, client.ts / useAuth.tsx / featureFlags untouched.

## Per case

| Case | On main's adapter | With this branch |
|---|---|---|
| Race 1: both refresh same token, both answered (A first / B first) | pass | pass |
| Race 2: B gets `refresh_token_already_used`, access token valid (A first / B first) | pass | pass |
| Race 3: access token expired, A saved first, B rejected | pass | pass |
| Race 4: sign-out on B during A's in-flight refresh | pass | pass |
| Unit: stale tab s1, sign-out elsewhere, sign-in s2 with no read between | FAIL (bc_out stayed, no cookie) | pass (fix in setItem) |
| Unit: same session_id refresh after sign-out | pass (pins existing) | pass |
| Unit: missing / garbage / non-JSON access_token, missing held id | pass (pins existing) | pass |

Why the races pass unchanged: auth-js 2.120.0's commit guard re-reads storage through our adapter, and the
adapter returns the shared cookie (or null under bc_out), so the loser of race 1 discards its rotated tokens,
race 2/3's non-retryable error sees a valid stored session and keeps it, and race 4's guard sees null and
discards A's tokens. In race 3 B never calls removeItem; had it done so, the held-token check would still
not wipe A's newer cookie.

Fix: `sessionIdOf(value)` (module-private) reads `session_id` from the access token JWT payload; never throws.
`heldSessionId` is set and cleared with `heldRefreshToken`. In setItem under bc_out=1 with a held session,
only BOTH ids present AND different = new sign-in (write cookie, delete bc_out). Else fail closed.

## Run output (branch head)

```
npx vitest run src/lib src/hooks tests/ssr
 Test Files  106 passed (106)
      Tests  2249 passed | 2 skipped (2251)
npx vitest run src/lib/__tests__/sharedSessionRace.test.ts src/lib/__tests__/sharedSessionStorage.test.ts
      Tests  39 passed (39)
same two files with main's sharedSessionStorage.ts:
      Tests  1 failed | 38 passed (the stale-tab s1 -> s2 sign-in case)
npx tsc --noEmit -p tsconfig.app.json: 25 errors, all app/routes "./+types/*" (react-router typegen not run), 0 in branch files
npm run check:mojibake: 3665 files scanned, no cp1252 corruption.
```

Prod shape (read-only count, auth.sessions): 1721 sessions, 155 users, 0 null session ids, max 1336 sessions
for one user, so session_id is always present and differs per sign-in.

## Next
Switch `sharedSession` is still OFF. Turning it on is a separate brief. PR body is in
`docs/handover/shared-session-s3-pr-body.md` (gh not used by this worker; owner/orchestrator opens the PR).
