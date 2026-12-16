# Handover: several emails C1b (dispatch-ticket dt_928af48492dc)

## Done
- All 5 brief files changed; inventory in `docs/handover/several-emails-c1b-INVENTORY.md`.
- tsc run on d3f8618: 0 errors in branch files (0 errors repo-wide).
- No PR opened: this worker may not run `gh api` (brief) and `gh pr` is refused in this sandbox. **Owner/orchestrator: open the PR from `claude/several-emails-c1b` with the body below.**

## Left / next steps
- Open the PR; read checks per job; add the Vercel preview URL to the body.
- Next slice (per brief): JoinPage, TicketPickerB1, EmailCodeProof.
- GAP-2/GAP-3 in the inventory (callback stops on its skeleton when the session vanished elsewhere / the dynamic import fails).

## PR body (both body checks exit 0)

## Summary
- Several emails C1b: code that runs right after a sign-in now waits for the move to the main account, then re-reads the session, so it never acts on the second account. Behind `flags.severalEmails`; OFF = today exactly (no new call, no new request, no static import).
- `src/lib/accountSwap.ts`: `registerSwapSignOut`, `sessionAfterSwap()` (null = stop), and every `account-signin-swap` ask carries `timeout: 10_000` (an abort ends as no-answer).
- `AccountSwapGate.tsx`: registers the app signOut.
- `AuthCallback.tsx` (`resolveSession`): after `recordCallback("ok")`, before `claimAtSignIn`, the session is replaced by `await sessionAfterSwap()`; every later use takes the new user.
- `MagicLinkConfirmation.tsx` (`verify`): after a good `verifyOtp`, before `onVerified()`; null = no `onVerified`, never the wrong-code path.
- Inventory: `docs/handover/several-emails-c1b-INVENTORY.md` (22 rows, 20 of 20 post-sign-in uses covered, 3 GAPs).

## Verified on real data
- Shapes surveyed: read-only counts on prod (stsdtacfauprzrdebmzg): 176 auth users, 12 never signed in, 122 signed in within 30 days, 103 first-sign-in shape (last sign-in within a minute of creation), 0 users with more than one auth identity; no several-emails table in prod yet, so no joined second email exists to survey.
- Checks run: src/lib/__tests__/accountSwap.test.tsx 38/38 green (12 new tests fail on main first, the 2 switch-OFF behaviour tests pass on both); tsc 0 errors; check:mojibake clean; lint chain 34/40 links green, the 6 red links (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid) are equally red on main and name none of these files; check:bundle-budget main vs head: identical first-load sizes per route (both exit 1 on the same pre-existing perf-budgets.json entry for dancer-app.tsx).
- NOT verified: a real swap with the switch ON (needs a deployed account-signin-swap and a joined second email); Vercel preview walk; PR checks on GitHub.

## Phone QA
- Sizes checked: 390x844 (local dev build, switch OFF).
- Walked: /auth?mode=signin and /auth/callback?mode=signin: render as before, no horizontal scroll (scrollWidth 390), no page errors. No visual change in this slice (screens 15/16 unchanged from C1a).
- Not verified: switch ON on a phone; screen 16 after a failed swap from the callback on a real device.
