# BRIEF: shared session slice 3, two-tab refresh race proven and new sign-in clears the signed-out marker (flag off)
Brief-version: 1
Branch: claude/shared-session-s3. Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 30%.
Size: 4 files, 350 lines
Design: none (no screen change)

## Goal
Two gaps before switch `sharedSession` can go on. The switch stays OFF in this PR.

## Read first (facts from the installed library, @supabase/auth-js 2.120.0)
- With no `lock` option (our client.ts) the client takes NO navigator.locks lock. It single-flights refreshes inside one client, then a "commit guard" in `_callRefreshToken` re-reads storage and discards rotated tokens if the stored refresh token changed or was removed during the fetch.
- On a non-retryable refresh error it re-reads storage and keeps the session if the stored access token is still valid; otherwise `_removeSession` (our adapter removeItem).
- The `lock` option is deprecated, and navigator.locks is per origin, so it cannot coordinate www with a subdomain. DO NOT add a `lock` option and DO NOT write a cookie mutex.

## What main lacks
- a test that runs two real auth clients against one shared cookie jar -- grep: sharedSessionRace
- a new sign-in is told apart from a refresh in a tab that still holds an old token -- grep: session_id

## Files
- src/lib/sharedSessionStorage.ts (edit, setItem only plus a small helper): read `session_id` from the access token JWT payload of the value (base64url decode, never throws, returns null when absent or unreadable). Hold it next to heldRefreshToken (set and cleared at exactly the same moments). In setItem, when bc_out=1 and this tab holds a session: if the new value and the held one BOTH have a session_id and they DIFFER, this is a new sign-in: write the shared cookie and delete bc_out. Same id, or either id missing: unchanged behaviour (return, marker stays). Failing closed (stays signed out) is the required direction.
- src/lib/__tests__/sharedSessionStorage.test.ts (edit): stale tab holding session s1, sign-out elsewhere, same tab signs in with no read between (session s2): bc_out cleared, cookie holds s2. Same session_id refresh after sign-out: marker stays, no cookie. Missing or garbage access_token: marker stays, no throw. These must fail on main where the behaviour is new.
- src/lib/__tests__/sharedSessionRace.test.ts (new): two real clients made with createClient from @supabase/supabase-js (same options as client.ts: flowType implicit, persistSession, autoRefreshToken false in the test, call refreshSession / getSession yourself), each with its own createSharedSessionStorage: a www host and an event-subdomain host, one shared fake cookie jar, separate localStorage, mocked fetch for /token with controllable resolve order. Cases:
  1. both refresh the same token at once, server answers both (different new tokens), either order: exactly one token set survives in the cookie, both clients' next getSession returns it, no bc_out.
  2. A refreshes; B's request comes back `refresh_token_already_used` while the access token is still valid: nobody signed out, cookie keeps A's token, no bc_out.
  3. same as 2 but the stored access token already expired and A had saved first: B must not sign A out.
  4. sign-out on B while A's refresh is in flight: after it resolves, no cookie session, bc_out=1 stays.
- docs/handover/shared-session-s3.md (new, short): per case, pass on main's adapter or needed a fix, and the run output.

If a race case fails, fix it inside sharedSessionStorage.ts when the fix is small and local; if it needs a change to client.ts or a lock, leave the case as `it.fails` with a comment, say so at the top of the handover, and stop there.

## Do NOT touch
client.ts, useAuth.tsx, featureFlags, scripts/flag-expiry.json, clearSignedOutMarker (keep as is, do not call it from new code). No switch on. Never merge or approve.

## Run
npx vitest run src/lib src/hooks tests/ssr ; npx tsc --noEmit -p tsconfig.app.json ; npm run check:mojibake. ASCII only.

## Done when
Tests green, branch pushed, PR open (body from the repo template; if gh is refused write docs/handover/shared-session-s3-pr-body.md instead). Commit subject ends "[worker-done <ticket>]". Report the head sha.
