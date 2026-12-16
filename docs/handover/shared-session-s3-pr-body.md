## Summary
- Shared session slice 3 (switch `sharedSession` stays OFF). Proves the two-tab refresh race with two real supabase-js clients on one shared cookie jar, and lets a new sign-in in a tab that still holds an old session clear the signed-out marker.
- New sign-in vs refresh is told apart by the access token `session_id` claim: both present and different = new sign-in; same or missing = refresh, marker stays (fails closed).
- All four race cases pass on main's adapter unchanged; no lock option, no cookie mutex. Per-case table in `docs/handover/shared-session-s3.md`.

## Scope
- [x] Changes touch only src/lib/sharedSessionStorage.ts, its tests, a new race test and the handover.
- [x] No client.ts, useAuth.tsx, featureFlags or flag-expiry change; switch not turned on.

## Verified on real data
- Shapes surveyed: read-only count of auth.sessions on prod: 1721 sessions, 155 users, 0 null session ids, max 1336 sessions per user (session_id always present, new per sign-in). Real-shape JWT fixture (with session_id) already in sharedSessionStorage.test.ts.
- Checks run: npx vitest run src/lib src/hooks tests/ssr (106 files, 2249 passed, 2 skipped); new stale-tab sign-in test fails on main's adapter and passes here; 6 race cases pass on both; tsc -p tsconfig.app.json 0 errors in branch files (25 pre-existing react-router typegen errors); npm run check:mojibake clean.
- NOT verified: switch is off, so no browser walk across real www / subdomain hosts; real GoTrue reuse-interval timing not exercised (fetch is mocked); full CI job list not run locally beyond the commands above.

Brief: brief/shared-session-s3 docs/briefs/BRIEF-shared-session-s3-lock-marker.md. Ticket dt_08377a7674d7.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDDHoBYYbMgVzT9wuP
