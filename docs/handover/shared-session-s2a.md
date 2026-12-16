# Handover: shared-session s2a (adapter wired into the Supabase client, switch OFF)

Ticket dt_16fbd22f6b4c. Brief: `brief/shared-session-s2:docs/briefs/BRIEF-shared-session-s2a-wire.md`.
Branch `claude/shared-session-s2a`. Slice 1 handover: `docs/handover/shared-session-s1.md`.

## Done
All five "What main lacks" greps are present on this branch:
`? createSharedSessionStorage()`, `flowType: 'implicit'`, `sharedSessionWiring`, `warnRefusedOnce`,
`Module-private, covered through the adapter`.

## Deviation
- N8: only `buildSharedCookie` lost its export, so only its comment changed. `encodeSessionValue` is still
  exported and imported by the slice-1 test, so its "Exported for tests" comment is still true and was left alone.

## Review (one round, /code-review medium)
One finding: client.ts is a SINGLE_MODULE_PIN, so the new import could move modules into supabase-client or
add requests. Measured against an origin/main build: sharedSessionStorage joins supabase-client (+2.0 KB on
/event and /auth, +0.1 KB home), 0 new chunks, 0 new pullers. The 3 over-budget routes and the
lib-account <-> lib-event-rules chunk cycle are the same on main (pre-existing, not from this PR).

## Not done here
- PR not opened by the worker: this run was told never to call `gh api`, and `gh pr` is refused in the
  sandbox. The PR body below passes both label checks (exit 0); paste it when opening the PR.
- Preview URL: Vercel API blocked by the sandbox proxy (needs owner: Vercel token / network).

tsc run on fa37a5a (+ this docs commit): 0 errors in branch files.

## Next (slice 2b)
Sign-out calls `markSignedOut()`, sign-in path `clearSignedOutMarker()` (useAuth.tsx, personScopedStorage.ts,
app/lib/eventSubdomain.ts). Browser test on a real `*.bachatacalendar.co.uk` host before the switch goes on.

## PR body (validated)

## Summary
Shared session slice 2a (ticket dt_16fbd22f6b4c, brief `brief/shared-session-s2:docs/briefs/BRIEF-shared-session-s2a-wire.md`).
- `src/integrations/supabase/client.ts`: `auth.storage = typeof window !== 'undefined' ? createSharedSessionStorage() : undefined`; `flowType: 'implicit'` pinned (S11). Banner, SSR guard, persistSession/autoRefreshToken/detectSessionInUrl kept.
- `src/lib/sharedSessionStorage.ts`: N4 `warnRefusedOnce` (one console.warn per page on a size refusal, chunk counts only, no values); N8 comment on `buildSharedCookie` now "Module-private, covered through the adapter".
- `tests/ssr/sharedSessionWiring.test.ts` (new): source pins, node import does not throw, switch-off adapter = plain localStorage with zero cookie writes, S14 grep pin (no app/ or src/ file reads the request Cookie header).
- `src/lib/__tests__/sharedSessionStorage.test.ts`: N4 test. `docs/handover/shared-session-s1.md`: N7 helper list, 2 chunks, test count, 2a/2b split.
- Switch `sharedSession` stays OFF (expiry 2026-12-30 untouched). No new getItem/localStorage read of the sb key (N2).

## Verified on real data
- Shapes surveyed: no new survey; slice 1's read-only survey (2026-12-16, 172 users, user_metadata max 338 chars, 1 identity each) is the REAL_SHAPE fixture the adapter tests still run; with the switch off the stored session shape is untouched localStorage.
- Checks run: vitest sharedSessionStorage + tests/ssr (7 files, 106 passed); tsc -p . and -p tsconfig.app.json 0 errors; eslint on touched files clean; check:mojibake clean; check-flag-expiry passed; chunk vitest 96 passed; build:ship ok; bundle budget vs main: sharedSessionStorage rides in supabase-client (+2.0 KB on event/auth, +0.1 KB home), 0 new chunks, 0 new pullers; the 3 over-budget routes and the lib-account/lib-event-rules chunk cycle are identical on main (pre-existing); browser at 390x844: /auth renders, live client flowType implicit, storage round-trips through localStorage, document.cookie empty.
- NOT verified: Vercel preview URL (Vercel API blocked by the sandbox proxy, needs owner: Vercel token); a real sign-in (no Supabase network in the sandbox, home route 500s on DNS there, unrelated); switch ON on a real *.bachatacalendar.co.uk host (slice 2b / later).
