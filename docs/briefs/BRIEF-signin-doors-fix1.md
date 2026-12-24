# BRIEF: three small fixes before the sign-in doors switch goes on
Brief-version: 2
Branch: claude/signin-doors-fix1
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 40%.
Size: 8 files, 300 lines
Design: owner-approved drawing 2026-12-24; the box is src/components/auth/SignInPanel.tsx (on main).

## Goal
Owner, 2026-12-24: fix these, then the switch VITE_ENABLE_SIGNIN_DOORS goes on. All three apply only with the switch on. Off = exactly today.

## What main lacks
- changes: shared wrong-code words and a top-of-page team invite -- grep: signinDoorsWrongCode

Found on a flag-on walk at 390x844:
1. Claim link, add-events, start-organiser, code step: the terms line under the cream box ("Entering the code confirms you agree...") is pale grey on white and hard to read. Give it the same colour and size as the terms line inside SignInPanel. Words and where terms are recorded do not change.
2. Team invite (/invite/:token): after "Yes, that's mine" the email step sits about 60px scrolled, so the "... invited you to manage ..." chip is hidden under the header. It must open at the top, at 390 and 320 wide. Find the cause first (autofocus or a kept scroll position); if the switch-off screen does the same, fix it for both and say so.
3. Wrong or expired code on team invite, claim link (both looks), add-events and start-organiser: the words must be the ones SignInPanel shows on the other doors. Grep SignInPanel for the exact strings and share them through one export named signinDoorsWrongCode; no second copy. Do not show a tries count or a lock the door does not have. Keep each door's clearing of the boxes and its own resend wait.

## Files
- src/modules/admin-organisers/join/JoinPage.tsx
- src/modules/organiser/claim-link/ClaimLinkPage.tsx
- src/modules/organiser/doors/screens.tsx, ClaimDoor.tsx
- src/modules/organiser/self-signup/SelfSignupPage.tsx
- src/modules/organiser/shared/components/EmailCodeProof.tsx (change only what the `cream` prop turns on; signed-in callers stay as today)
- src/components/auth/SignInPanel.tsx (only to export the words)
Door.test.tsx pins the bytes of EmailCodeProof.tsx: update the pin with a note, loosen no assertion.

## Rules that must survive
Team invite binds the email before the send. No createUser change. Typed email is never lost on an error. No signal keeps the code and offers "Try again".

## Six situations
- Signed out: the case that sees the box.
- No signal: message shown, email and code kept.
- Reload or Back: as today per door.
- Second save: one send, one verify.
- Account type: unchanged.
- Off or not loaded: switch off = today's words and screens.

## Do NOT touch
Ticket buying, class-join, teacher-claim, ambassador, door-join, useAuth, the Supabase client, migrations, workflows. Never merge or approve. Never run gh api.

## Done when
A test for each of the three that fails on main; tsc, npm run lint, check:mojibake, knip, unit suite and every applicable CI job run before the last push; at 390x844 and 320 nothing spills. One PR from claude/signin-doors-fix1 with the repo PR template filled (Verified on real data, Phone QA, say what was not verified); if the description cannot be edited, put it in docs/handover/signin-doors-fix1.md. Commit subject ends "[worker-done <ticket>]". Report head sha and minutes taken.
