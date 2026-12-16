## Summary
Shared session slice 2b (switch `sharedSession` stays OFF). Sign-out now ends the shared session on every subdomain: AuthProvider signOut calls `markSignedOut()` just before `clearPersonScopedStorage()`, so bc_out=1 is set and bc_sess* deleted before the leave runs (review B2/S1 of #3326). `media` is a reserved subdomain label (S12). With the switch off markSignedOut is a no-op (test proves zero cookie writes). Four-step sign-out order and the 3 s server cap are unchanged.

Not done: `clearSignedOutMarker` on sign-in was not added (brief step 2: no test of a real sign-in path shows bc_out left set; the one edge is written up in docs/handover/shared-session-s2b-signout.md).

## Verified on real data
- Shapes surveyed: none needed, no DB read or query change; session value shape is the supabase-js sb-*-auth-token JSON, as in slice 1.
- Checks run: npx vitest run src/hooks app/lib/eventSubdomain.test.ts src/lib/__tests__/sharedSessionStorage.test.ts (8 files, 135 tests green); new tests run against unfixed useAuth first (3 of 9 red); npx tsc --noEmit -p . (0 errors in touched files); eslint on touched files (0 errors); npm run check:mojibake; /code-review low, one round, no findings.
- NOT verified: switch on in a real browser across www and a real event subdomain (the switch is off and the adapter is not wired into client.ts until slice 2a); full npm run lint and pre-ship not run.

## Phone QA
- Sizes checked: 390x844 not walked: no screen, layout or copy change (sign-out behaviour with the switch off is unchanged).
- Walked: none, no visible change.
- Not verified: a phone walk of sign-out with the switch on (switch off, not wired).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiChqFcuQe1gXooSxcp
