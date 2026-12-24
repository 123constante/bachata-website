# BRIEF: one shared hook for "send the sign-in code" and "check the code" (sign-in popups, PR 1 of 2)
Brief-version: 2
Branch: claude/signin-popup-p1-hook
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 30%.
Size: 4 files, 450 lines
Design: none (no screen change)

## Goal
Move the email send and code check logic of the live sign-in page into one hook, so that PR 2 can put the same box inside three popups without a second copy. /auth must look and act exactly as today. No switch, no UI change.

## What main lacks
- One hook used by both halves -- grep: useEmailCodeSignIn

## Files
- src/hooks/useEmailCodeSignIn.ts (new)
- src/pages/Auth.tsx (edit: handleSendMagicLink around :372-523, handleCodeVerified around :525)
- src/components/MagicLinkConfirmation.tsx (edit: verify around :156-210, resend around :252)
- a test file for the hook (new)

## What to build
1. Hook owns: signInWithOtp send (shouldCreateUser and emailRedirectTo exactly as today), verifyOtp (type email), the 3-wrong-codes lock, code run-out (OTP_LIFETIME_SECONDS), the 60 s resend cooldown (OTP_RESEND_COOLDOWN_SECONDS), account swap when another account is signed in, and the funnel counts (trackAuthStep code_sent, code_ok, code_fail).
2. The hook takes returnTo and a "surface" value from the caller. Pages keep today's values. PR 2 will count popup sign-ins apart from /auth, so the surface must be a parameter and must not change what /auth records today.
3. returnTo support for an event's own domain: a full address is passed through where authRouting fullOnEventHost applies, for both the code path and the email link.
4. Things the hook must NOT own: navigation, what happens after a good code (the caller decides), and any markup.
5. Typed email and typed code are never lost on any error.
6. Tests: wrong, expired, locked after 3, resend inside 60 s, rate limit, send fails, offline, double call on send and on verify, account swap, each funnel count. Run them against the current behaviour, not a new design: if today's code does something odd, keep it and say so in the PR body.
7. Run: the new test file, every existing test naming Auth or MagicLinkConfirmation, npx tsc --noEmit -p . , npm run lint, npm run check:mojibake, and the CI jobs in .github/workflows that apply to these files. All green before the last push.

## Six situations
- Signed out: the normal case; a signed-in other account is the account swap case.
- No signal: message shown, email and code kept.
- Reload or Back: as today (same email shows the code box, nothing re-sent).
- Second save: double tap sends once and verifies once.
- Account type: organiser and dancer alike, unchanged.
- Off or not loaded: n/a because this PR has no switch and no new screen.

## Do NOT touch
AuthPromptModal, LevelRatingSignInSheet, GoingSheet, RsvpBlock, FestivalHub, LevelRatingPrompt, useAuth, the Supabase client, any workflow. Never merge or approve. Never run gh api: read files with git.

## Done when
Tests green, one PR open from claude/signin-popup-p1-hook, body uses the repo PR template including "Verified on real data" (say honestly what was not verified). Commit subject ends "[worker-done <ticket>]". Stop after the push and report the head sha and minutes taken.
