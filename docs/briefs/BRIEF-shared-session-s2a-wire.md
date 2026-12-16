# BRIEF: shared session slice 2a, wire the cookie adapter into the Supabase client (flag off)
Brief-version: 2
Branch: claude/shared-session-s2a
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 30%.
Size: 5 files, 180 lines
Design: none (no screen change)

## Goal
Slice 1 (website#3326, merged) added `createSharedSessionStorage` in src/lib/sharedSessionStorage.ts, not used anywhere. Wire it as the Supabase `auth.storage` and pin the sign-in flow. Switch `sharedSession` (VITE_ENABLE_SHARED_SESSION) stays OFF: with it off the adapter is plain localStorage, exactly as today. Plan: ~/.claude/plans/FEATURE-subdomain-signin-A1.md (S1-S16). Sign-in is risky: keep the diff small.

## What main lacks
- client.ts uses the shared adapter in the browser -- grep: ? createSharedSessionStorage()
- client.ts pins flowType implicit (S11; today it is the library default, which is implicit in the installed supabase-js; the pin stops a later upgrade or @supabase/ssr from moving it to PKCE) -- grep: flowType: 'implicit'
- test that no SSR loader or document-cache path reads the Cookie header (S14) -- grep: sharedSessionWiring
- N4 log when a session write is refused for size (log, never throw, never print cookie values) -- grep: warnRefusedOnce
- N8 stale comment fixed -- grep: Module-private, covered through the adapter

## Files
- src/integrations/supabase/client.ts (edit; it is auto-generated, keep the banner and the SSR-safe `typeof window` guard, edit only the auth block)
- src/lib/sharedSessionStorage.ts (edit: N4 console.warn once per page when a write is refused for size, no values; N8: fix the comment on buildSharedCookie/encodeSessionValue that says "Exported for tests" since the exports were removed)
- src/lib/__tests__/sharedSessionStorage.test.ts (edit: N4 test)
- tests/ssr/sharedSessionWiring.test.ts (new: client.ts source contains createSharedSessionStorage, flowType 'implicit', the `typeof window` guard; importing the client in node does not throw; no file under app/ or src/ reads `request.headers.get('cookie')` / `Cookie` for page loaders, grep-pinned, S14)
- docs/handover/shared-session-s1.md (edit: N7 helpers list now says they are module-private; chunks 2, 25 tests; slice 2 split into 2a wiring and 2b sign-out)

## What to build
1. client.ts auth block: `storage: typeof window !== 'undefined' ? createSharedSessionStorage() : undefined`, add `flowType: 'implicit'`, keep persistSession, autoRefreshToken, detectSessionInUrl. Import from '@/lib/sharedSessionStorage'. The flag-off path must be byte-for-byte the localStorage behaviour (the adapter already does this: test it through the client wiring test with the flag off).
2. Hard line from review r2 (N2): no storage read outside auth-js's own lock. Do not add any getItem/localStorage read of the sb key in new code.
3. N4, N8, N7 as listed. Name the N4 helper `warnRefusedOnce`; the N8 comment text must contain "Module-private, covered through the adapter"; the wiring test file holds the S14 grep pin. Existing comments in files you edit stay.
4. Run: npx vitest run src/lib/__tests__/sharedSessionStorage.test.ts tests/ssr ; npx tsc --noEmit -p tsconfig.app.json (no new errors in changed files) ; npm run check:mojibake ; node scripts/check-flag-expiry.mjs ; npx knip is run by CI: do not add unused exports. ASCII only.

## Do NOT touch
useAuth.tsx, personScopedStorage.ts, app/lib/eventSubdomain.ts (slice 2b). The flag default and expiry (stays off, 2026-12-30). No switch on. Never merge or approve.

## Done when
Tests above green, PR open, branch pushed. Commit subject ends "[worker-done <ticket>]". Report the head sha.
