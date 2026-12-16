# Handover: shared session slice 2b (sign-out clears the shared cookie, media reserved)

Ticket: dt_ab67d74e15ec. Brief: brief/shared-session-s2:docs/briefs/BRIEF-shared-session-s2b-signout.md (v2).
Branch: claude/shared-session-s2b. Switch `sharedSession` stays OFF.

## Done
- `src/hooks/useAuth.tsx`: signOut calls `markSignedOut()` immediately before
  `clearPersonScopedStorage()`. The four-step order and SIGN_OUT_SERVER_WAIT_MS are unchanged.
  With the switch off it does nothing (it returns early).
- `app/lib/eventSubdomain.ts`: `media` added to RESERVED_LABELS (S12); one explicit test case added.
- `src/hooks/__tests__/useAuth.sharedSession.test.tsx` (new, describe "B2 journey" + S13), real
  AuthProvider + real markSignedOut/adapter, fake Domain cookie jar shared by a www tab and a subdomain tab:
  - sign-in on A (www), sign-out on B (subdomain): bc_out=1, bc_sess* gone, sb-* localStorage gone,
    A's next getItem is null and A's permanent local copy is cleaned (S1);
  - a www page reload holding only the old local copy stays signed out (no migration back);
  - session is ended everywhere BEFORE the leave runs (a navigation can unload before step 4);
  - server revoke never answering (3 s cap): still marked signed out;
  - switch off: zero cookie writes, device still cleared as before;
  - supabase local signOut error: "failed" as before; client fetch failing: "failed", nothing touched;
  - S13: a stale tab removing its r1 leaves the newer r2 cookie and sets no bc_out;
  - a new sign-in (setItem from a tab holding no session) clears bc_out and shares again.
  Ran against the unfixed useAuth: 3 of 9 fail (journey order, before-leave, switch-off call), all pass with the fix.
- vercel.json: `media` appears only in images.remotePatterns (the CDN host), not a label list; left alone.

## Not done / found (needs a decision, not wired)
- Brief step 2: `clearSignedOutMarker` NOT added. supabase-js saves every sign-in (verifyOtp, OAuth
  code exchange, magic link) through `setItem`, which already clears bc_out when the tab holds no
  session. One edge it cannot tell apart: a tab that still holds an OLD refresh token, has not read
  storage since the sign-out elsewhere, and signs in again without any read in between -- the adapter
  treats that setItem as a background refresh and leaves bc_out set (that tab then reads itself signed
  out on reload). It is the same signal as a refresh, so no test of the real sign-in flow proves
  it; slice 2a/3 owner should decide whether to call clearSignedOutMarker on a SIGNED_IN event.

## PR
gh is refused in this session and the routine forbids `gh api`, so the PR could not be opened from here.
Open it from: https://github.com/123constante/bachata-website/pull/new/claude/shared-session-s2b
Body (already passes check-pr-real-data-verified and check-pr-phone-qa): `docs/handover/shared-session-s2b-pr-body.md`.

## Next steps
1. Open the PR with that body (owner/orchestrator).
2. Slice 2a wires the adapter into client.ts; then the switch can be tried on a preview.

## Checks
- tsc run on 1ba6a43: 0 errors in branch files (npx tsc --noEmit -p .).
- vitest: 8 files, 135 tests green; eslint touched files 0 errors; check:mojibake clean.
- Preview: Vercel builds the branch preview on push; URL not read from here (no gh / Vercel token used).
