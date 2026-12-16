# BRIEF: shared session slice 2b, sign-out clears the shared cookie, media is a reserved label (flag off)
Brief-version: 2
Branch: claude/shared-session-s2b
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 30%.
Size: 4 files, 150 lines
Design: none (no screen change)

## Goal
Review r1/r2 of website#3326 left two HARD lines for the wiring: B2 (sign-out in one place must end the session everywhere, www must not re-sign-in from its permanent localStorage copy) and S1 (a dead session found by a later read is cleaned). Also S12: `media` becomes a reserved subdomain label. Switch `sharedSession` stays OFF; with it off every call below is a no-op (the helpers already return early when the switch is off).

## What main lacks
- explicit sign-out calls markSignedOut -- grep: useAuth.sharedSession
- reserved label media -- grep: "docs", "media"
- test of the B2 journey in the real AuthProvider signOut -- grep: B2 journey
- clearSignedOutMarker on a new sign-in: the adapter's setItem already clears bc_out when this tab holds no session; do NOT add a second call unless a test shows the sign-in path (verifyOtp, OAuth callback, magic link) leaves bc_out set

## Files
- src/hooks/useAuth.tsx (edit: in signOut, call markSignedOut() from '@/lib/sharedSessionStorage' immediately before clearPersonScopedStorage(); it never throws; keep the four-step order and the SIGN_OUT_SERVER_WAIT_MS cap untouched)
- src/hooks/__tests__/useAuth.sharedSession.test.tsx (new: with an injected/mocked jar and the flag on: sign-in in A, sign-out on B-host (call signOut), then A's next getItem returns null and bc_out=1 is set, bc_sess* gone, localStorage sb-* gone; sign-out with the server call timing out still marks signed out; signOut with the flag off writes no cookie; stale tab does not wipe a newer cookie (S13); typed input never lost: signOut failure path returns "failed" as before)
- app/lib/eventSubdomain.ts (edit: add "media" to RESERVED_LABELS)
- app/lib/eventSubdomain.test.ts (edit: the it.each over RESERVED_LABELS already covers it; add one explicit case for "media")

## What to build
1. As above. Name the describe block "B2 journey" in the new test file. S1: a dead session reached through a later read is cleaned because sign-out marks the marker, and the adapter's removeItem already deletes the cookie only if it still holds this tab's refresh token (S13); add a test, do not change slice 1 behaviour.
2. vercel.json: check `grep -n media vercel.json`; there is no reserved-label list there today (verified); change it only if a list of labels exists.
3. Run: npx vitest run src/hooks app/lib/eventSubdomain.test.ts src/lib/__tests__/sharedSessionStorage.test.ts ; npx tsc --noEmit -p tsconfig.app.json ; npm run check:mojibake. ASCII only.

## Do NOT touch
client.ts and sharedSessionStorage.ts (slice 2a, another branch). personScopedStorage.ts (it already clears sb-* localStorage keys). No switch on. Never merge or approve.

## Done when
Tests above green, PR open, branch pushed. Commit subject ends "[worker-done <ticket>]". Report the head sha.
