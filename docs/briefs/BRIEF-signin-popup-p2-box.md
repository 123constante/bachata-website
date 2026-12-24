# BRIEF: the email box inside the sign-in popups, behind a switch (sign-in popups, PR 2 of 2)
Brief-version: 2
Branch: claude/signin-popup-p2-box
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 40%.
Size: 15 files, 1000 lines
Design: branch origin/proto/signin-popup, folder prototype/signin-popup (read with git show; never merge that branch)

## Goal
A signed-out visitor who taps "I'm going", a dance level, or "who's coming" types their email and code inside the popup and stays on the event. Behind switch VITE_ENABLE_SIGNIN_POPUP (flag signinPopup). Off = exactly today.

## What main lacks
- The switch and the box -- grep: VITE_ENABLE_SIGNIN_POPUP

## Screen file
`git show origin/proto/signin-popup:prototype/signin-popup/SignInBox.tsx` moves to src/components/auth/SignInBox.tsx as it is. Small additions only; do not restyle or reword it. Flow.tsx beside it is made-up data: take every text from it (titles, reasons, error messages, wrong-code wording) and drive the real box from useEmailCodeSignIn (src/hooks/useEmailCodeSignIn.ts, merged in PR 1).

## Files
- src/components/auth/SignInBox.tsx (new, copied)
- src/components/auth/SignInPopup.tsx (new: the real data for the box)
- src/lib/featureFlags.ts, scripts/flag-expiry.json (flag signinPopup, expiry 2027-01-07)
- src/modules/event-page/bento/blocks/RsvpBlock.tsx (going popup)
- src/components/LevelRatingPrompt.tsx and LevelRatingSignInSheet.tsx (level popup; read its chunk ratchet note first)
- src/pages/FestivalHub.tsx (festivals popup; keep which festival was tapped)
- src/modules/going/GoingSheet.tsx (who's coming: one "Continue with email" button)
- src/hooks/useEmailCodeSignIn.ts (small fixes below only)
- tests

## What to build
1. Load the box lazily (lazyWithRetry), only on tap. No new weight on the event page; check:bundle / perf budgets stay green.
2. Titles and reasons: going "Say you're going" + "Your first name shows on the nights you're going to."; level "Save your answer"; who's coming "See who's coming". Level and who's-coming reasons come from the drawing (main.tsx cases level and gate). HTML entities in JSX, never raw Unicode punctuation in new code (the copied file is the exception only if check:mojibake passes on it).
3. Night card (going and festivals): weekday, date, event name, start-end time, going count. Going: the event snapshot occurrence startsAt/endsAt and useNightGoing count/countKnown; it must show the night tapped on a weekly series. Unknown or 0 count shows times only; no end time shows start only. Level popup: no card. No new reads.
4. Send: signInWithOtp through the hook with createUser true. The going intent (writeGoingIntent) and pending level (stashPendingLevelRating) are written at SEND time, before any session. Who's coming saves no going intent. Closing the box forgets the going intent.
5. returnTo is the FULL address on an event's own domain (authRouting fullOnEventHost), for both code and emailed link.
6. After a good code: call acceptTerms() as /auth does, show the "finishing" step, and send the person through /auth/callback?returnTo=... so claims, sign-up questions, finish-profile and return run unchanged. The PAGE owns this handover, not the popup: RsvpBlock must not drop the popup or flash the profile popup the moment a session appears, and LevelRatingPrompt must not close the sheet on canRate before the handover.
7. Hold useGoingIntentAutoSave (RsvpBlock) and the pending level send (LevelRatingPrompt) until sign-in has fully finished, account swap included. Test it.
8. Who's coming: the sheet is z-70/71 and dialogs z-50, and Escape closes the sheet. Close the sheet first; the page owns the box.
9. Count popup sign-ins apart from /auth: pass surface "popup_going", "popup_level", "popup_fest" or "popup_who" to the hook, and record the code send with that source through trackAnalyticsEvent (check how analytics event names are registered). Do NOT add trackAuthStep steps: the SQL allowlist would need a migration.
10. New person: the box says questions come next (questionsNext) when the account is a first sign-in (isFirstSignIn, src/lib/auth-otp-routing.ts). J3 (account with unfinished profile) must keep the going tap through the finish-profile prompt: prove it with a test.
11. Typed email is remembered as /auth does, and is never lost on any error.

## Traps found in the PR 1 review (fix and test each)
- The hook returns invite_only for ANY 403 on a create attempt, including a refused email provider. Use classifySendKind (src/lib/codeStep.ts) so the popup shows the drawn refused-email message. /auth keeps what it shows today.
- The hook saves the code step and never clears it after a good code: the popup calls forgetCodeStep(), or /auth can reopen a used code box.
- auth_code_verified always records route "returning": let the caller pass the route so new accounts count as new.
- The hook records no terms consent and sets no pending role keys: the popup does what pages/Auth.tsx does.
- Wrong-code count and send time are read from storage only on mount: restoring a saved step must not reset the lock.
- A send joining one already running matches on email only: never start a second popup send with other createUser or returnTo while one runs.

## Failure list (test each)
Wrong code; expired code; three wrong = locked; resend inside 60 s; rate limit; send fails; refused email provider; offline; double tap on send and on verify; popup closed while sending; emailed link used after the code; already signed in in another tab; storage blocked (sign-in works, tap not remembered); second account signs in (going intent dropped); Enter key and iOS code autofill.

## Checks before the last push
New and existing tests for every touched file, npx tsc --noEmit -p . , npm run lint, npm run check:mojibake, knip, the bundle and perf budget checks, and every other CI job in .github/workflows that applies. Screen check: at 390x844 and 320 wide with the switch on, nothing spills sideways and the box matches the drawing.

## Six situations
- Signed out: the only case that sees the box; signed-in people never do.
- No signal: message shown, email and code kept, Try again.
- Reload or Back: popup gone; the same email shows the code box, nothing re-sent; no new history entry.
- Second save: double tap sends once, verifies once; the remembered tap is used once.
- Account type: dancer and organiser alike get the normal callback.
- Off or not loaded: switch off = today's popups and buttons; box chunk fails to load = existing lazy retry.

## Do NOT touch
pages/Auth.tsx looks, ticket buying, organiser or team doors, locked pages, useAuth, the Supabase client, any migration or workflow. Never merge or approve. Never run gh api: read files with git.

## Done when
Tests green, one PR open from claude/signin-popup-p2-box, body uses the repo PR template including "Verified on real data" (say honestly what was not verified) and Phone QA. Commit subject ends "[worker-done <ticket>]". Stop after the push and report the head sha and minutes taken.
