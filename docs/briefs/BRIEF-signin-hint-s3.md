# BRIEF: a fresh sign-in (code or emailed link) returns to the event (PR3 of 3)

Repo: Website. Branch: claude/signin-hint-s3. One PR. Same switch `signinHint` as PR1/PR2 (src/lib/featureFlags.ts, `VITE_ENABLE_SIGNIN_HINT === 'true'`, already present). Default OFF; flag off = byte-identical.
Size: 5 files, 400 lines max (src/pages/Auth.tsx, src/pages/AuthCallback.tsx, 3 test files under tests/client/).
Design: no new screen. Owner decision 2026-12-03: EVERY sign-in journey lands back where the person started; unknown = last known; landing straight to the dashboard.
Owner words: "Seamless sign-in journeys: no false Sign in, no extra hops."

## Problem (read the code first)
PR2 returns an already-signed-in person, and "Continue browsing", to the event URL. A FRESH sign-in does not: the event URL is dropped on the way.
- src/pages/Auth.tsx ~354-358: `emailRedirectTo` callback URL carries only `explicitReturnTo`. `eventReturnUrl` (Auth.tsx ~133) is not carried.
- src/pages/Auth.tsx ~425-431 `continueToCallback` (code route): same, only `explicitReturnTo`.
- src/pages/AuthCallback.tsx ~114 `safeReturnTo = sanitizeReturnTo(...)`: an absolute event URL fails sanitizeReturnTo (correct, never change it), so `land()` (~138-148) goes to `/account/continue` instead of the event.
Result: person taps Sign in on an event page, enters the code, and ends on the dashboard, not the event.

## Change (flag on only)
1. Auth.tsx: when `eventReturnUrl` is set (flag on, passed sanitizeEventReturnUrl), add it as `returnTo` on BOTH the emailRedirectTo callback URL and the continueToCallback params (same query name `returnTo`, URL-encoded by URLSearchParams). `explicitReturnTo` wins as today; the two never both apply.
2. AuthCallback.tsx: flag on: `const eventReturn = flags.signinHint && !safeReturnTo ? sanitizeEventReturnUrl(searchParams.get("returnTo")) : null`. Where the callback honours a returnTo (`land(safeReturnTo)` at ~295 and the fallback at ~155), a non-null `eventReturn` leaves via `window.location.assign(eventReturn)` instead of `navigate`. Reuse the existing `shouldHonorReturnTo` rule (read it: sign-up honours only in the cases it allows; a sign-up that is not honoured keeps today's landing). `recordLanding()` still fires once. A throwing/blocked assign falls back to `navigate("/", { replace: true })`. Typed input is never lost.
3. `navigateToSignInFallback` (~160): keep an event return across the "link expired, try again" bounce: pass `eventReturn` back as `returnTo` (flag on only), so a second try still returns to the event.
4. Never edit `sanitizeReturnTo`. Reuse `sanitizeEventReturnUrl` (src/lib/authRouting.ts); no second copy of the host rule. Reuse `leaveForEvent`/`eventExit` from Auth.tsx if importing it creates no cycle; else export a tiny shared helper from src/lib/authRouting.ts.

## Cleanup (same PR, small)
- Do NOT touch docs/ (the orchestrator deletes the stale HANDOVER-signin-hint files separately).
- Test only (no behaviour change): useAuth with flag OFF never reads or writes the `bc_hint` cookie; Account.tsx organiser.legacyArea key behaves as accountRouting expects.
- NOT in this PR (list in PR body as follow-up): header first gate uses PR1 looser check; host rule shared with app/lib/eventSubdomain.ts; blocked-cookie browser bounces Sign in back to the event.

## Tests (new files under tests/client/; fail on unfixed code first)
- Auth: with an event returnTo, the emailRedirectTo URL and the continueToCallback navigation both carry it (encoded); flag off: neither does; explicit relative returnTo unchanged.
- AuthCallback: valid event URL, signed in -> assign called once with it (not navigate); invalid/evil host (`https://evil.com/`, `https://x.bachatacalendar.co.uk.evil.com/`, `javascript:`) -> today's landing; flag off -> today's landing; assign throws -> navigate('/'); expired link keeps the event return on the retry URL.
- Sign-up path: honoured or not exactly per shouldHonorReturnTo.
- sanitizeReturnTo tests untouched and green.

## Rules
HTML entities in JSX. Files over 2 KB via scripts/safe-edit.py / safe-write.py. Run every applicable CI step locally. Cap 5 files / 400 lines; if more is needed stop and say so in the PR body. PR body from ~/.claude/docs/pr-body-template.md with an honest "Not verified" (cross-origin redirect not walked; Dell flag-on walk before release). Sign-in code: request DEEP independent review. Do not merge.
