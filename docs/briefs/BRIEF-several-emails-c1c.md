Size: 5 files, 250 lines
Design: mockup v4 screens 15 and 16 (built in C1a, unchanged here). No visual change in this slice.

# Several emails C1c: code screens, ticket checkout and invite join wait for the account swap

Repo 123constante/bachata-website, base fresh origin/main. Read this brief with `git fetch origin brief/several-emails-c1c && git show FETCH_HEAD:docs/briefs/BRIEF-several-emails-c1c.md`. Never run `gh api`.

## Why
A sign-in with a person's second email is moved to their main account (`src/lib/accountSwap.ts`). C1b made AuthCallback and MagicLinkConfirmation wait for that. Three more places call `verifyOtp` and then act at once; they must wait too and use the MAIN account.

## Inventory first
Write INVENTORY.md (paste it in the PR body): every `verifyOtp` caller in `src` (not tests) and, for each, every later use of the session, user id or typed email, file:line, GAPs listed. End with a coverage count (X of Y). If you find a caller outside this brief's files, list it, do not edit it.

## Files (5)
`src/modules/organiser/shared/components/EmailCodeProof.tsx`, `src/modules/tickets/TicketPickerB1.tsx`, `src/modules/admin-organisers/join/JoinPage.tsx`, `src/lib/accountSwap.ts`, `src/lib/__tests__/accountSwapCallSites.test.tsx` (new).

## Switch
`flags.severalEmails` (exists). OFF = today exactly: no new call, no new request, same order of state updates. Load the module only inside the flag check, same shape as AuthCallback.tsx: `const { sessionAfterSwap } = await import('@/lib/accountSwap');`. No static import at call sites. A thrown import or swap must never show a wrong-code message.

## accountSwap.ts
Remember the address of the last session that was swapped away (memory only, never stored or logged). Export `wasSwappedFrom(email: string): boolean` (trimmed, case-insensitive). Cleared by `forgetSettledSwaps` and `__resetAccountSwapForTests`.

## EmailCodeProof.tsx
In `verify`, after a good `verifyOtp` and before `onProven()`: flag on = `if (!(await sessionAfterSwap())) return;` (keep the button busy while waiting; clear busy on return). Callers are unchanged (ClaimLinkPage, OrganiserSheet, SelfSignupPage, PublicClaimCard x2, ClaimAnyonePage, TeacherLinkClaimPage).

## TicketPickerB1.tsx
Both `checkCode` and `checkCodeStep`: after a pass and BEFORE `setVerifiedEmail` / `startPayment`, flag on = await `sessionAfterSwap()`. null = stop: no payment, clear busy (the app gate shows the failed screen). Otherwise the buyer email is the returned `session.user.email`, not the typed one. `busy` stays true while waiting, so a second tap cannot pay twice.
Lost-reply path (about :418): the swap may already have run, so the session email is the main one, not the typed one. Flag on: treat as a pass when the session email equals the typed email OR `wasSwappedFrom(typed)`; then take the same post-swap path. Keep the `verifySeq` checks after every new await.

## JoinPage.tsx
`verify`: after a good `verifyJoinCode` and before `claimAtSignIn`: flag on = await `sessionAfterSwap()`; null = return (the existing finally or an explicit `setLinking(false); setBusy(false)` must run). `recordJoinRoles`, the completion query key and `rememberUnmatched` use the returned session's user.
Reload re-check (about :101, `rememberedStop` effect): flag on = await `sessionAfterSwap()` before `claimAtSignIn`; null = stop, clear linking.
NOT in this slice: `joinModel.ts` email-hint check (`wrong_account` when the main email differs from the invited one). Name it in the PR body; it is handled with the server "invites resolve to main" work before the switch goes on.

## Tests (accountSwapCallSites.test.tsx)
Flag on: each of the three screens calls nothing further when `sessionAfterSwap` is null; ticket payment body carries the main email after a swap; lost reply + swapped = pass; lost reply + unrelated session = still not a pass; JoinPage calls `claimAtSignIn` only after the swap resolves. `wasSwappedFrom` true after a swap, false after sign-out. Flag off: `@/lib/accountSwap` is never imported or called. Run each new test against the unchanged code first.

## Done
tsc 0 new errors; the new test, `accountSwap.test.tsx`, `ticketCodeStep.test.tsx`, `EmailCodeProof.test.tsx` and the invite tests green; `npm run check:bundle-budget` compared main vs head (switch OFF: same); lint chain links that touch these files green. PR body from the template with a "Not verified" line.
