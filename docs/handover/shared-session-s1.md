# Handover: shared-session s1 (cookie storage adapter + switch, NOT wired)

Ticket dt_50babceef153. Brief: `brief/shared-session-s1:docs/briefs/BRIEF-shared-session-s1.md`.

## Done
- `src/lib/sharedSessionStorage.ts` (new). Exports:
  - `createSharedSessionStorage(deps?)` -> `{ getItem, setItem, removeItem }` (supabase-js storage shape, sync).
    `deps` = `{ host, isSecure, cookieJar: { get, set }, local, enabled }`; defaults = location / document.cookie /
    localStorage / `flags.sharedSession`.
  - `markSignedOut(deps?)`: `bc_out=1` Domain-wide 90d, deletes all `bc_sess*`, removes this host's `sb-*` keys.
  - `clearSignedOutMarker(deps?)`.
  - exported for tests: `encodeSessionValue`, `splitSessionValue`, `SHARED_SESSION_CHUNK_CHARS`.
    `buildSharedCookie`, `decodeSessionValue` and the max-age constant are module-private (N7), covered
    through the adapter.
- Flag `sharedSession` (`VITE_ENABLE_SHARED_SESSION`), OFF; `scripts/flag-expiry.json` expiry 2026-12-30.
- `src/lib/__tests__/sharedSessionStorage.test.ts`: 25 tests after the review round (26 after slice 2a's N4 test), all briefed cases plus the review fixes.
- Not imported anywhere: `grep -rn createSharedSessionStorage src` = the module and its test only.

## Deviations from the brief (review round, one round, all fixed in-PR)
- Cookie format: count cookie is `bc_sess.n=<n>.<gen>` and each chunk `bc_sess.<i>=<gen>.<base64url>`. A reader
  mid-write in another tab sees mixed generations: it gets this host's local copy, and nothing is deleted
  (no false sign-out). A missing chunk still = signed out, all chunks deleted.
- `bc_out` is cleared by `setItem` only on a NEW sign-in (this tab held no session). A background token refresh
  in a tab that still holds a session, after a sign-out elsewhere, writes localStorage only (else the old tab
  would sign everyone back in).
- Stale-tab guard: the held refresh token is set by `setItem` and the FIRST `getItem` only (later reads do not
  move it). `removeItem` that deletes the shared cookie goes through `markSignedOut` (leaves `bc_out`), so www
  cannot migrate its old local copy back.
- Max 2 chunks (~6 KB); larger = localStorage only (slice 2a: one `console.warn` per page, no values).

## Measured cookie bytes (brief asked: measure, do not guess)
Shape survey (prod, read-only, counts/lengths only, 2026-12-16): 172 users, user_metadata max 338 chars
(p95 315), app_metadata max 45, 1 identity per user (identity_data max 338), 0 anonymous users.
A fixture at that MAX shape (user object + identities + a JWT carrying user_metadata): JSON 2829 chars ->
**2 chunks, 3824 cookie bytes total**. That is just OVER the brief's 3800 line, so per brief the whole value is
kept (no `user` stripping) and this is reported. Each chunk is ~3000 chars, well under the 4096 per-cookie limit.

## Risk for the owner (review finding, NOT changed: design choice)
The whole session incl. the 90-day refresh token is in a JS-readable cookie sent to EVERY host under
`.bachatacalendar.co.uk`. Any subdomain pointed at third-party infra (a vendor CNAME, a dangling DNS record) or
an XSS on any event subdomain gets a replayable refresh token. Before turning the switch on: confirm no
subdomain points off-platform; consider Max-Age tied to the session.

## Left / next (slice 2, split in two)
- 2a (wire, ticket dt_16fbd22f6b4c, branch `claude/shared-session-s2a`): `client.ts` `auth.storage` =
  `createSharedSessionStorage()` behind the `typeof window` guard, `flowType: 'implicit'` pinned (S11), N4
  size-refusal warn (`warnRefusedOnce`), N8 comment, `tests/ssr/sharedSessionWiring.test.ts` (wiring, node
  import, switch-off = localStorage, S14 no Cookie-header read). Switch stays OFF.
- 2b (sign-out): sign-out calls `markSignedOut()`, sign-in path `clearSignedOutMarker()` (useAuth.tsx,
  personScopedStorage.ts, app/lib/eventSubdomain.ts).
- Browser test on a real `*.bachatacalendar.co.uk` host (Domain cookies cannot be set on previews by design).

## Checks
- `npx vitest run src/lib/__tests__/sharedSessionStorage.test.ts`: 21 passed.
- `node scripts/check-flag-expiry.mjs`: passed. `npm run check:mojibake`: clean. eslint on touched files: clean.
- tsc run on the pushed head: 0 errors in branch files (0 errors repo-wide).
- Size: 4 code files + this handover, ~620 lines: OVER the brief's 400-line cap (module ~370, tests ~245).
