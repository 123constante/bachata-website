# Several emails C4a: full-screen "Change main email" and the delete-account note

Brief-version: 2
Branch: claude/several-emails-c4a
Size: 5 files, 300 lines
Design: mockup v4 https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE screens 17 and 19 (values below; frozen).

Repo 123constante/bachata-website, base fresh origin/main. Never run `gh api`.

## What main lacks
- A full-screen "Change main email" dialog; today the button only toggles the old form under the list -- grep: change-main-send
- A card on the delete-account page naming the emails that will stop opening the account -- grep: delete-signin-emails-note

## Files
- `src/components/account/ChangeMain.tsx` (new)
- `src/components/account/DeleteEmailsNote.tsx` (new)
- `src/components/account/__tests__/changeMainDeleteNote.test.tsx` (new)
- `src/components/account/SignInEmails.tsx` (open ChangeMain instead of the `changeOpen && fallback` toggle; update its existing test only if it breaks)
- `src/pages/AccountSettings.tsx` (mount the note in `Delete()` only)

## What to build
0. Write INVENTORY.md first: every string, state and control below, each with file:line or GAP, and report the coverage count (X of Y). Paste it in the PR body.

Switch `flags.severalEmails` (exists, OFF). OFF = both pages exactly as today, no new request; load both new components with `lazy()` only when ON, with an error boundary so a failed chunk never breaks the page.

### ChangeMain (screen 19)
Same full-screen frame as `AddEmail.tsx` (Radix Dialog, `org-theme fixed inset-0 z-[80]`, px 16 py 12, gap 12). Theme variables only, no new hex.
- Head row: h1 22px extrabold "Change main email"; X button 44x44, radius 12, bg card2, aria-label "Close".
- 15px "Your main email is {masked}. Our emails go there." Mask with the same helper SignInEmails uses.
- Email input: aria-label "Your new email", placeholder "you@example.com", min-h 44, radius 12, border line-strong, px 12, 16px text, autofocus, autoCapitalize none, spellCheck false.
- Button "Send links", full width, min-h 44, radius 12, 14px semibold. Disabled look: bg card2, muted text, no border. Enabled: the same solid style AddEmail uses.
- 13px muted "Same as today: you open one link in each inbox."
- Behaviour: reuse today's `EmailSection` logic (`supabase.auth.updateUser({ email })`, `isPlausibleEmail`, same-as-current check, `user.new_email` pending message "Almost there: check both inboxes. ...", same failure line). Do not invent new wording for those states. Sending: button "Sending" with ellipsis entity, one call per tap. Typed text stays on every error.
- Refuse an address already in the added list (compare lower case against the list SignInEmails already has, pass it as a prop): 13px "That email is already on this account.", no call.
- Close: X, Escape and browser Back behave as AddEmail does. Closing mid-request must not set state after unmount.

### DeleteEmailsNote (screen 17)
On the delete page, directly under the page's top, above the delete controls. Fetch with `fetchSigninEmails` and `signinEmailsKey` from `@/lib/signinEmails`. Render nothing while loading, on error, when disabled, or with zero added emails.
Card (the page's existing card/Section style, gap 8):
- title 15px semibold: exactly 1 added email "Both emails are on this account"; 2 added "All your emails are on this account".
- 15px: "{main} and {added} will both stop opening it." / for three: "{a}, {b} and {c} will all stop opening it." All masked with `distinctMasks`.
- 15px: "Sign in with either one within 30 days to undo." / for three: "Sign in with any one within 30 days to undo."
Do not change the delete page's typed confirmation, buttons, blockers or erase logic.

## Tests
Table: flag OFF (old form, no note, no RPC); ON: change main opens dialog; disabled/enabled button; same address; already-added address; send ok shows pending; send fails keeps text; double tap one call; note with 0, 1, 2 added, disabled, error. Existing AccountSettings and SignInEmails tests stay green.

## Done
tsc 0 new errors, those tests green, `npm run build` ok, `check:knip` and `check:mojibake` green. No non-ASCII in source. PR body from the template with a "Not verified" line and any visible difference from the values above.
