# Brief: several emails C3a, add another email (type, code, added)

Repo 123constante/bachata-website. Branch from fresh origin/main. One PR. Model: Sonnet.

Size: 5 files, 400 lines

Keep tests table-driven and short. Behind `flags.severalEmails` (exists, OFF). Switch OFF = today exactly: no new request, no new chunk fetched.

## Files
- `src/components/account/AddEmail.tsx` (new, loaded with `lazy()` from SignInEmails)
- `src/components/account/SignInEmails.tsx` (the "Add another email" button opens AddEmail; drop the `onAdd` prop, keep "total < max_emails" rule)
- `src/lib/signinEmails.ts` (the calls below)
- `src/components/account/__tests__/SignInEmails.test.tsx` (add-flow tests go here too)

## First: inventory
Write `docs/handover/several-emails-c3a-INVENTORY.md`: every element, string and style value in "Screens" below, one row each. The PR body says "X of Y rows match"; list every visible difference.

## Calls (server is live; use `rpcLoose`, as signinEmails.ts does)
1. `request_signin_email_v1({p_email})` -> `{ok:true, expires_at}` or `{ok:false, error}`: `disabled | not_signed_in | invalid_email | own_email | already_added | max_emails | rate_limited`.
2. `confirm_signin_email_v1({p_code})` -> `{ok:true, needs_login:true}` or `{ok:true, other_user_id}` or `{ok:false, error}`: `disabled | not_signed_in | no_pending_request | expired | too_many_attempts | wrong_code`.
3. Only if `needs_login`: `supabase.functions.invoke('account-signin-add', {body:{email}})` -> `{ok:true, other_user_id}` or `{ok:false, error:'code_required'|'disabled'}`; non-2xx = failure.
4. `join_preview_signin_email_v1({p_other_user_id})` -> `{ok:true, kept_user_id, can_join, refusals, accounts}` or `{ok:false, error}`.
5. Auto-join ONLY when step 2 said `needs_login` AND `can_join` AND `kept_user_id` is the signed-in user: `join_signin_email_v1({p_other_user_id, p_kept_user_id})` (always both arguments) -> `{ok:true,...}` = "Email added". `kept_changed` = run step 4 again.
6. Every other case (the email already had a login, or kept is not the signed-in user, or can_join false) belongs to the next slice (C3b). For now show the fallback view below, and keep this branch one function with `otherUserId` and the preview as arguments so C3b can replace it.

The code works once. After step 2 succeeds, "Try again" must resume at step 3/4/5, never call step 2 again. `code_required` from step 3, 4 or 5 = the "run out" view.

## Screens
Full screen, not a bottom sheet (fixed, covers the viewport, a real dialog with focus trap; Radix Dialog). Theme variables, never hex: page #0f0d0b, text #f6f1e7, muted #a39a8b, close and disabled fill #231f19, input border #776e60 (stronger line), error #ff8a7a (--danger), solid button bg #f6f1e7 text #15120e (--btn / --btnfg). Use the settings page variables that resolve to these.
Frame: padding 12px 16px, column, gap 12px, line-height 1.4. Header row: h1 22px weight 800 left; Close button 44x44, radius 12, fill, "&#10005;" 18px, aria-label "Close". Px sizes only.
Input: type email, aria-label "Your other email", placeholder "you@example.com", min-h 44, full width, radius 12, 1px border (error colour while an error shows), padding 0 12px, 16px, autofocus.
Solid button: min-h 44, full width, radius 12, padding 0 16px, 14px weight 600, no border. Disabled: fill #231f19, muted text.
Error line: `role="alert"` 13px error colour. Notes: 13px muted.
Text link: min-h 44, no border, 13px muted, underlined.

A. Type. Title "Add another email". 15px "We&rsquo;ll send a 6-digit code to that email." Input. Button "Send code". While empty or not an email: disabled, note under it "Type the email you want to add.". While sending: "Sending&hellip;", disabled, one call only.
  - request failure (throw, not_signed_in, unknown): error above the button "We couldn&rsquo;t send the code. Your email is still here. Try again.", button stays enabled. In this state the 15px lead line is not shown (mockup).
  - own_email / already_added: "That email is already on this account." and button disabled until the email is edited. max_emails: "You already have 3 emails." rate_limited: "Too many codes. Try again in an hour." invalid_email: "Type the email you want to add."
B. Code. Title "Enter the code". 13px muted "We sent a code to {maskEmail}. It works for 15 minutes." Six inputs, grid 6 equal columns gap 8, height 52, centred 22px weight 700, radius 12, 1px border, aria-label "Digit N", numeric keyboard, `autocomplete="one-time-code"`, paste fills all, Backspace moves back. Button "Check code" (disabled under 6 digits; no auto-submit). Link "Change email" (back to A, email kept).
  - wrong_code: red borders, digits KEPT, "That code isn&rsquo;t right. Change a digit and try again."
  - expired / too_many_attempts / no_pending_request ("run out"): lead line becomes "We sent a code to {maskEmail}." (no 15 minutes), digits kept, red borders, "That code has run out. Nothing changed.", button "Send a new code" (runs step 1; rate_limited shows its message here).
  - network failure: digits kept, "We couldn&rsquo;t check the code. Your digits are still here. Try again.", button "Try again".
C. Added. Title "Email added". 15px "You can now sign in with {new} or {main}." (`distinctMasks`, so two never look the same). 13px muted "We sent a short notice to both." Button "Done".
D. Fallback (temporary, C3b replaces it). Title "Add another email". Error line "We couldn&rsquo;t add that email. Nothing changed." Button "Done".
`disabled` from any call: close and refetch the list (it then shows today's EmailSection).
Close (X or Escape) at any step: back to the list, nothing else changes; refetch the list after C. Reopening starts empty. Typed input is never cleared by any error.

## Tests
One table over every error code and state above; retry after step 3, 4 and 5 failures never calls confirm again; double tap on each button = one call; no auto-join when the email had a login, when kept is not me, or when can_join is false; switch OFF calls nothing. Existing AccountSettings and SignInEmails tests stay green (update the `onAdd` ones).

## Done
tsc 0 new errors, tests green, `npm run check:bundle-budget` switch OFF same as main, lint links for these files green. Server switch is off in prod, so say what was mocked. PR body from the template with a "Not verified" line.
