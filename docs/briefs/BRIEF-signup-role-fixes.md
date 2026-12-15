# Brief: Sign-up keeps claim links, resend keeps role ticks, callback fallback keeps the role landing
Brief-version: 2
Branch: claude/signup-role-fixes
Lane: careful. Repo 123constante/bachata-website. One PR.
Size: 5 files, 200 lines
Design: none (no visual change; routing and stored-value fixes)

## Goal
Three sign-up faults (read in code on main ae38b7d7a, not reproduced):
1. Ticking Organiser at sign-up drops the returnTo of a class invite or claim link.
2. "Resend code" after a page reload overwrites the stored role ticks (and maybe the account metadata) with the empty form, so Teacher/DJ is lost.
3. When /auth/callback cannot fill the profile stub, its fallback skips the Teacher/DJ landing.

## What main lacks
- extends: claim and class-invite paths count as task returns -- grep: TASK_PREFIXES

## Files
src/lib/auth-otp-routing.ts, src/pages/Auth.tsx, src/pages/AuthCallback.tsx, and at most 2 existing auth test files.

## What to build
1. auth-otp-routing.ts isTaskReturnTo: paths under /join/class/ and /claim/ (covers /claim/:token, /claim/teacher/:token, /claim/teacher-link/:token) are task returns. Bare /join/class, /claim, and /join/a/:code (ambassador) do not change. In the PR body say what an Organiser-ticked sign-up from /join/a/:code loses today (report only).
2. Auth.tsx handleSendMagicLink: on resend, do not write or remove pending_profile_role or PENDING_ROLE_INTENT_KEY, and do not send options.data (GoTrue can rewrite metadata of a not-yet-confirmed user from it; check this claim and say what you found). A first send stays exactly as today. A resend must still work: same shouldCreateUser and emailRedirectTo (check whether returnTo survives the reload; if it does not, report it).
3. AuthCallback.tsx navigateToSignedInFallback: a sign-up's Teacher/DJ ticks move the landing by the same signupIntentLanding rule as the normal path. An explicit, event or stashed returnTo still wins. An organiser seat, or an unknown seat, keeps today's landing. A fallback that fires before roles are known keeps today's landing. Do not change the order Organiser seat > Teacher > DJ (owner choice, not this PR).

## Situations to test
Organiser+Teacher sign-up with returnTo /claim/teacher/x, /claim/x, /join/class/x: returns there. Browse returnTo (/parties, /organisers): unchanged. Reload then resend: both storage keys unchanged, no data sent, code box still shows "sent" or the error. Fresh first send: unchanged. Fallback with teacher ticks and no seat: teacher area; with no ticks: "/".

## Do NOT touch
TicketPickerB1.tsx and src/modules/tickets (another window owns them), supabase/**, workflows, .env*.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) with every line filled (never "TO FILL"); typecheck and the auth tests pass; last commit subject ends with the [worker-done ...] marker.
