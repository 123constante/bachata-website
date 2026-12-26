Branch: claude/hunt-w3-signin
Size: 12 files, 700 lines
Brief-version: 2
Design: none (bug fixes; screens keep their current look)

# WEBSITE: hunt wave 3 sign-in finishes and never hangs (B42, B43, B44, B45, B47, B48)

Fix every bug below at its cause. Each bug needs a test that fails before the fix and passes after it. One commit per bug.

Rules: reuse before new code. No layout or look change beyond what a bug names; if a fix needs a new screen, step or visible element that is not described, do not build it and say so in the PR body. No database change: where a fix says "admin repo", do the website half only and name the rest in the PR body. Typed input is never lost. HTML entities in JSX. Calendar files are off limits. You may add test files. If the file cap is not enough, fix the bug inside the listed files and name the rest in the PR body.

Inventory first: before editing, list every screen and save you will touch (INVENTORY.md section in the PR body) with a coverage count.

## What main lacks
- changed: B42 is fixed -- grep: hunt_w3_b42_fixed
- changed: B43 is fixed -- grep: hunt_w3_b43_fixed
- changed: B44 is fixed -- grep: hunt_w3_b44_fixed
- changed: B45 is fixed -- grep: hunt_w3_b45_fixed
- changed: B47 is fixed -- grep: hunt_w3_b47_fixed
- changed: B48 is fixed -- grep: hunt_w3_b48_fixed

## Files
- `src/pages/AuthCallback.tsx`
- `src/pages/Auth.tsx`
- `src/components/auth/SignInDoor.tsx`
- `src/components/auth/SignInPopup.tsx`
- `src/hooks/useEmailCodeSignIn.ts`
- `src/integrations/supabase/client.ts`
- `src/modules/admin-organisers/join/JoinPage.tsx`
- `src/lib/accountSwap.ts`
- `src/lib/authCallbackError.ts` (new, only if needed)
- `src/lib/finishSignIn.ts` (new, only if needed)
- tests beside the files above (new)

## Bugs
### B42 Used or expired emailed link: nine seconds of 'Signing you in', and a sign-up comes back as a plain sign-in
- Where: `src/pages/AuthCallback.tsx:593` (signin) - PLAUSIBLE
- What the person sees: People tapping an old or already used link wait 9 seconds for nothing, and an organiser signing up loses the role they had picked.
- How it happens: Someone signs up as an organiser and taps the emailed link after it was already opened by a link scanner, a preview or an earlier tap. They land on /auth/callback?mode=signup#error=access_denied&error_code=otp_expired. The page ignores the error, shows a skeleton for 9 s, then sends them to /auth?mode=signin. The door is now in sign-in mode, so on Send it deletes the stored role choice, and the next callback has mode=signin and ignores the sign-up roles in the metadata for routing.
- Proof: Code path holds: AuthCallback.tsx:591-610 waits 9000 ms and never parses error or error_code from the hash; :227-233 always redirects to /auth?mode=signin; Auth.tsx:587 gives signUpRole null in signin mode; SignInDoor.tsx:135-142 then removes the stored role keys; AuthCallback.tsx:357-367 ignores sign-up roles when mode=signin. useEmailCodeSignIn.ts:185 does set emailRedirectTo. Not proven: that the live email template contains a tappable link (the template is not in either repo) and no live reproduction.
- Long-term fix: One helper (lib/authCallbackError.ts) reads error/error_code from hash and query on mount; with no session, go to the fallback at once. navigateToSignInFallback keeps the original callbackMode, and only an explicit sign-in choice by the person clears pending_profile_role. First check the Supabase email template: if it sends codes only, remove the link wait path instead. Guard: table of URL shape by mode by session giving destination, delay and stored roles.

### B43 After a successful sign-in, a stalled read leaves 'Signing you in' on screen for as long as the request hangs
- Where: `src/pages/AuthCallback.tsx:317` (signin) - CONFIRMED
- What the person sees: On weak signal the person is signed in but sits on a skeleton with no button and no message.
- How it happens: A phone moves from wifi to a poor mobile connection just after the code is accepted. The session lands, the 15 s safety timer is cleared, and the deletion-status call hangs. The page stays on the skeleton until the browser itself gives up on the request.
- Proof: AuthCallback.tsx: the 15s timeout is cleared as soon as the session resolves. After that, signInDeletionTarget (around line 317; lib/accountDeletion has only try/catch), claimOrganisersAtSignIn, fetchMyPersonaId and the dancer_profiles read are awaited with no time limit, and the Supabase client has no custom fetch or abort. The screen shows only skeletons and 'Signing you in'. A read that stalls rather than fails leaves the person there with no way out.
- Long-term fix: Root cause: time limits are added call by call (only some reads use withTimeout). Put one overall deadline round the whole post-session routing in AuthCallback that falls back to navigateToSignedInFallback, keeping the pending return address and claim stashes. Better still, give the Supabase client a global fetch with AbortSignal timeout for reads in src/integrations/supabase/client.ts. Guard: table test where each awaited call never settles and the page still leaves within the deadline.

### B44 'Send a new code' after three wrong tries is refused inside the first minute, with no countdown
- Where: `src/hooks/useEmailCodeSignIn.ts:135` (signin) - CONFIRMED
- What the person sees: The only button on the locked screen fails repeatedly for up to a minute.
- How it happens: The code arrives after 10 s and the person enters three wrong codes by 40 s. The box locks: 'Too many tries. Send a new code to carry on.' They tap 'Send a new code'; the server refuses because 60 s have not passed since the last email. The button stays live and each further tap is refused, with no seconds shown.
- Proof: useEmailCodeSignIn.ts: resting = countdown > 0 && !dead, so after 3 wrong codes 'Send a new code' is enabled inside the first minute. SignInPanel and SignInBox show the locked button disabled only while resending, and the countdown text only when not locked. A too-soon tap gives rate_limited -> 'wait', setCountdown(60) (invisible while locked) and the words 'Too many emails. Wait a minute, then try again.' It recovers after the wait.
- Long-term fix: Root cause: 'skip the wait when the code is dead' is a client assumption the mail server does not share (its per-address resend interval still applies). In the shared hook make resting depend only on the time since the last send (resting = countdown > 0), and show 'Send a new code in Ns' on the locked and expired button in SignInPanel, SignInBox and MagicLinkConfirmation (both its layouts). That covers SignInDoor, SignInPopup, CardSignInDoor and Auth. Guard: hook test locked-at-10s and locked-at-61s, plus a component test that the countdown is visible.

### B45 Signing in while buying a ticket never links an admin-made profile to the account
- Where: `src/modules/tickets/TicketPickerB1.tsx:391` (signin) - CONFIRMED
- What the person sees: A dancer, teacher or organiser whose page was made for them by an admin signs in through the ticket box and the site treats them as a brand new person until they next sign in elsewhere.
- How it happens: An admin recorded a profile against an email. That person's first sign-in on this phone is the ticket code card. The code passes and goes straight to payment. The dancer-profile claim, the organiser-page claim and the sign-in email copy are all skipped. The session persists, so no later sign-in repairs it; they are asked to build a profile that already exists.
- Proof: TicketPickerB1.tsx:391-394 codePassed only forgets the code step, sets the verified email and starts payment; verifyOtp is at ~420. claimAtSignIn is called only from JoinPage.tsx and AuthCallback.tsx (~292). SignInDoor and SignInPopup route through auth.callbackHref, so they are covered. The in-page code box in ticket checkout creates or signs in an account (shouldCreateUser true) and never passes through /auth/callback, so the sign-in-time profile claim does not run there. The other in-page hosts (EmailCodeProof users, AccountLinkPanel) were not each traced for an alternative claim. Code trace, not reproduced.
- Long-term fix: Root cause: the post-sign-in work is attached to a route (AuthCallback/JoinPage) rather than to the sign-in itself. Move claimAtSignIn (and any sibling post-sign-in step) into one afterSignIn function called from the shared verify path (useEmailCodeSignIn and every direct verifyOtp: TicketPickerB1, accountSwap.ts:152, EmailCodeProof), or from a single auth-state listener, idempotent so AuthCallback does not run it twice. It must not block payment on failure. Guard: a script or test that fails when supabase verifyOtp is called outside that one shared function.

### B47 An emailed link that takes over 15 seconds skips every after-sign-in step
- Where: `src/pages/AuthCallback.tsx:250` (signin) - PLAUSIBLE
- What the person sees: On a very slow connection the person ends up signed in, but without their claimed page, consent record, sign-up role or first questions.
- How it happens: A new person taps the emailed link on a very slow connection. After 15 s the callback gives up and goes to /auth. The auth client finishes a moment later and the session arrives there. Auth.tsx sees a signed-in user and goes directly to returnTo, not back through /auth/callback.
- Proof: In AuthCallback.tsx a 9s fallback timer (about 591-609) navigates to /auth if getSession returns no session, and a 15s timeout (250-255) covers the rest. Auth.tsx:205-214 then sends a signed-in user straight to returnTo, which skips AuthCallback's post-sign-in steps (claimAtSignIn at about 292, consent). The code path exists, but it needs a session that arrives after the fallback, and that timing was not reproduced. The finding's '15s' is really 9s in the no-session case.
- Long-term fix: Root cause is that post-sign-in steps live only inside AuthCallback. Move them into one idempotent finishSignIn(session) used by AuthCallback, the Auth.tsx already-signed-in redirect and JoinPage, or have the fallback keep listening and resume through resolveSession. Guard: a test with a late SIGNED_IN after the fallback asserting that claim and consent run once.

### B48 Leaving the page while the code is being accepted still pulls the person to the callback page
- Where: `src/components/auth/SignInDoor.tsx:103` (signin) - CONFIRMED
- What the person sees: Someone who pressed Back is moved to another screen a moment later.
- How it happens: On an in-page door the person enters the right code on a slow phone and presses Back while it says finishing. The door has unmounted, but when acceptTerms finishes (up to 2.5 s) it navigates with replace, overwriting the page they went back to.
- Proof: SignInDoor.tsx:95-104 awaits acceptTerms (up to CONSENT_TIMEOUT_MS 2500) then calls navigate(auth.callbackHref, {replace:true}) with no gone.current check, although the ref is set at :80-83 and used on the send path. SignInPopup.tsx:76-88 has the same shape, calling onSignedIn after the await. Read from code only.
- Long-term fix: Do not add a plain 'if gone return': parents can unmount the door because sign-in succeeded (claim pages hold it up with signingIn for this reason), and returning would break sign-in. Make the after-sign-in step owned by something that survives the door (the shared useEmailCodeSignIn or an auth-level handler): capture location at verify time, and navigate only if the person is still on that location; otherwise run consent and claim in the background. Apply to SignInDoor and SignInPopup. Guard: tests for leaving by Back during acceptTerms (no navigate) and parent swap on sign-in (still completes).

## Six situations
- Signed out: each fixed screen behaves as before unless the bug is about signing in.
- No signal: a failed read or send says so with a retry, never shown as empty, saved or the person&rsquo;s mistake.
- Reload or Back: no saved or typed state is lost; pending sign-in work runs once.
- Second save: a second tap while sending is ignored and is not reported as a failure.
- Account type: unchanged unless the bug names one.
- Off or not loaded: a part that fails to load shows the failed state with a retry.

## Done when
- A new test per bug fails before the fix and passes after it.
- `npm run test:unit`, `npm run lint` and typecheck (tests included) pass.
- The PR body says for each bug: fixed, or what is left and why.
- Push once. Never merge, approve or deploy. Never run `gh api`.
