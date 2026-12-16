Size: 5 files, 250 lines
Design: mockup v4 screens 15 and 16 (already built in C1a, unchanged here). No visual change in this slice.

# Several emails C1b: finish the account swap before sign-in steps run

Repo 123constante/bachata-website, base fresh origin/main. Read this brief with `git fetch origin brief/several-emails-c1b && git show FETCH_HEAD:docs/briefs/BRIEF-several-emails-c1b.md`. Never run `gh api`.

## Why
A sign-in with a person's second email is moved to their main account (`src/lib/accountSwap.ts`, gate `src/components/AccountSwapGate.tsx`). Code that runs right after sign-in must not act on the second account: wait for the swap, then re-read the session.

## Inventory first
Write INVENTORY.md (paste it in the PR body): every place after a sign-in that uses the session or user id in AuthCallback and MagicLinkConfirmation/Auth.tsx handleCodeVerified, file:line, GAPs listed. End with a coverage count (X of Y).

## Files (5)
`src/lib/accountSwap.ts`, `src/components/AccountSwapGate.tsx`, `src/pages/AuthCallback.tsx`, `src/components/MagicLinkConfirmation.tsx`, `src/lib/__tests__/accountSwap.test.tsx`.
NOT in this slice: JoinPage, TicketPickerB1, EmailCodeProof (next slice).

## Switch
`flags.severalEmails` (exists). OFF = today exactly: no new call, no new request. At call sites load the module only inside the flag check: `await import('@/lib/accountSwap')`. No static import there.

## accountSwap.ts
- `registerSwapSignOut(fn: SwapSignOut)`: the gate calls it (it already holds the app signOut). Fallback when nothing is registered: `supabase.auth.signOut({ scope: 'local' })`.
- `sessionAfterSwap(): Promise<Session | null>`: read `getSession()`; none = return null. `settleAccountSwap(session, registered signOut)`; `'failed'` = null. Otherwise read `getSession()` again and return it (null if gone). null means "stop": the gate has shown screen 16, or the person was signed out elsewhere.
- The function invoke gets `timeout: 10_000` (functions-js option; an abort lands in the `no-answer` branch), so an ask that never answers cannot hold the screen.

## AuthCallback.tsx
In `resolveSession`, after `recordCallback("ok")` and BEFORE `claimAtSignIn`: when the flag is on, replace the session with `await sessionAfterSwap()`; null = return. Every later use (`user`, metadata, `isFirstSignIn`, `claimOrganisersAtSignIn`) takes the new session's user. Keep `resolved.current` / timeout handling as is. Call no supabase method synchronously inside the `onAuthStateChange` callback.

## MagicLinkConfirmation.tsx
In `verify`, after a good `verifyOtp` and BEFORE `onVerified()`: when the flag is on, `await sessionAfterSwap()`; null = do not call `onVerified`. A swap problem must never reach the wrong-code path. Flag off: identical to today.

## Tests (accountSwap.test.tsx)
sessionAfterSwap: swapped returns the main session; joined:false returns the same; failed returns null; no session returns null; registered signOut used. An invoke that times out ends as no-answer. Switch OFF: neither call site imports or calls the swap. Order: claimAtSignIn is called only after the swap resolves. Run each new test against the unchanged code first.

## Done
tsc 0 new errors, the test file green, `npm run check:bundle-budget` compared main vs head (switch OFF: same), lint chain links that touch these files green. PR body from the template with a "Not verified" line.
