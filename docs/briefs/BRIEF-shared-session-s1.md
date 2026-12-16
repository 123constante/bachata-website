# BRIEF: shared sign-in A1 slice 1: cookie storage adapter + switch (no wiring)

Size: 5 files, 380 lines
Design: none (no screen change). Plan: plans/FEATURE-subdomain-signin-A1.md (copied below in short).
Lane: careful, deep review (sign-in). Branch: claude/shared-session-s1. Owner "build this: marker cookie" 2026-12-16. Flag `sharedSession` (VITE_ENABLE_SHARED_SESSION), OFF, expiry 2026-12-30 (release + 14d).

## Goal
A signed-in person on www should also be signed in on every <label>.bachatacalendar.co.uk. Slice 1 only adds a NEW module that is not imported by client.ts yet, plus the switch. With the switch off and nothing wired, behaviour is unchanged.

## What main lacks
- src/lib/sharedSessionStorage.ts -- grep: createSharedSessionStorage
- switch `sharedSession` in src/lib/featureFlags.ts -- grep: sharedSession
- tests for the adapter -- grep: sharedSessionStorage.test

## Files (max 5)
1. src/lib/sharedSessionStorage.ts (new)
2. src/lib/__tests__/sharedSessionStorage.test.ts (new)
3. src/lib/featureFlags.ts: `sharedSession: import.meta.env.VITE_ENABLE_SHARED_SESSION === 'true'` next to signinHint (~line 354), with a comment.
4. scripts/flag-expiry.json: add "sharedSession" with expiry 2026-12-30 (copy the shape used for signinHint ~line 98).
5. (optional) one small doc line in docs/ only if a check requires it.

## Module spec: `createSharedSessionStorage(deps?)` returns an object with the supabase-js storage shape { getItem(key), setItem(key, value), removeItem(key) } (sync, strings). `deps` = injectable { host, isSecure, cookieJar (document.cookie get/set), local (Storage) } so tests need no browser.

Mode: if the switch is off, OR host is not a site host (use `isSiteHost` from src/lib/signedInHint.ts), OR cookies are blocked (write then read-back fails): behave EXACTLY as plain localStorage (host-only: no Domain attribute is ever written on previews, localhost, vercel.app).

Switch on, site host:
- COOKIE: name `bc_sess` split into chunks `bc_sess.0`, `bc_sess.1`, ... each value <= 3000 chars after encodeURIComponent-safe encoding (base64url of the JSON string). Attributes: Domain=.bachatacalendar.co.uk; Path=/; Secure (https); SameSite=Lax; Max-Age=7776000 (90 days); NOT HttpOnly. A count cookie `bc_sess.n` holds the chunk number so a missing chunk is detected: a partial cookie = signed out, delete all chunks, no throw.
- Strip `user` from the stored JSON if supabase-js allows (only access_token, refresh_token, expires_at, expires_in, token_type, then rebuild user from getUser later)? DO NOT do this if it breaks `getSession()`: instead KEEP the whole value and just MEASURE total cookie bytes in a test; if over 3800 bytes for a real-shape session, report in the handover (do not guess). Keep whole value by default.
- getItem(key): only for keys matching /^sb-.+-auth-token$/ use shared logic; every other key passes to localStorage unchanged.
  1. If sign-out marker cookie `bc_out=1` (Domain-wide) is present: return null, and remove this host's localStorage copy of the key. (Prevents sign-out coming back from the www stored copy.)
  2. Else read cookie chunks; if complete and parsable return it.
  3. Else read localStorage (this host). If found AND host is www (or apex): write the cookie (one-time migration), keep the localStorage copy, return it. If found on an EVENT SUBDOMAIN while a cookie session exists: cookie wins, remove the subdomain copy. If found on an event subdomain and NO cookie: return it (checkout sign-in session, today's behaviour).
- setItem(key, value): write cookie chunks (delete surplus old chunks), ALSO write localStorage (dual write, rollback safety, permanent on www), delete the `bc_out` marker (a new sign-in clears it). If the cookie write is refused (size/blocked), keep localStorage and do not throw.
- removeItem(key): remove localStorage copy. Remove the cookie ONLY if it still holds the same refresh token this tab last read/wrote (stale tab "refresh token already used" must not wipe a newer shared cookie): keep an in-memory `lastSeenRefreshToken`; compare to the cookie's refresh_token.
- Export `markSignedOut()`: sets `bc_out=1` (Domain-wide, 90d), deletes all `bc_sess*` cookies and this host's sb-* localStorage keys. Used by sign-out in slice 2.
- Export `clearSignedOutMarker()`.
- Anonymous sessions (user.is_anonymous) are shared like any session; no special case.
- Never throw out of any method; every error falls back to localStorage behaviour.

## Tests (vitest, injected deps)
off=localStorage identical; non-site host never sets Domain; chunk roundtrip with a 7 KB value; missing chunk = null and cleaned; migration on www; subdomain cookie wins over old local copy; subdomain with no cookie keeps its checkout session; `bc_out` blocks www localStorage re-sign-in; setItem clears `bc_out`; stale-tab removeItem does not delete a newer cookie; cookies blocked falls back; real-shape session size measured and asserted < 3800 bytes (use a fixture shaped like a Supabase session with a user object).

## HARD RULES
- Do NOT import the module from client.ts, useAuth or anywhere else (slice 2 wires it). Do NOT touch client.ts, useAuth.tsx, personScopedStorage.ts, app/, vercel.json.
- No raw non-ASCII in source: use \u escapes / entities. Files over 2 KB: scripts/safe-edit.py or safe-write.py.
- No secrets, no real tokens in fixtures (fake strings only).
- Never run `gh api`; read this brief with `git fetch origin brief/shared-session-s1 && git show FETCH_HEAD:docs/briefs/BRIEF-shared-session-s1.md`.
- Over 5 files / 400 lines: STOP and say so in the PR body.

## Definition of done
`npx vitest run src/lib/__tests__/sharedSessionStorage.test.ts` green; `node scripts/check-flag-expiry.mjs` passes; `npx tsc --noEmit -p .` 0 errors; `grep -rn createSharedSessionStorage src` shows only the module and its test. Handover docs/handover/shared-session-s1.md (what is exported, measured cookie bytes). PR title "feat(auth): shared session cookie adapter, switch off, not wired (slice 1)".
