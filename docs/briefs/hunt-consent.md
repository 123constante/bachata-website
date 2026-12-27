# Brief: fix(sign-in): terms line on buy and invite, "Is this you?" before a claim link is used (B46 B93)
Brief-version: 2
Branch: claude/hunt-consent
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 14 files, 500 lines
Design: owner said "Build this" on drawing branch draw/hunt-b46-b93 @3838d7932. Frozen: no look or wording change.

## Goal
Every new account made while buying or accepting an invite sees the terms line and has acceptance recorded. A claim link is never used up by just opening it while signed in.

## What main lacks
- changes: a look before a claim link is used -- grep: peek_organiser_claim_link_v1
- changes: an emailed link from the ticket box records acceptance -- grep: emailRedirectTo in src/modules/tickets

## Start from the drawing
The seven `src/` files changed on origin/draw/hunt-b46-b93 are the real screens and tests. main has not changed them since. Bring exactly those `src/` changes over (`git checkout origin/draw/hunt-b46-b93 -- <file>`). Leave `prototype/` out. Read docs/handover/2026-12-27-hunt-draw-b46-b93.md on that branch.

## Database (separate admin job; do not write SQL)
- New `peek_organiser_claim_link_v1(p_token text)` returns jsonb `{state, name}`. state: live, mine, used, revoked, expired, owned, invalid, off. name only when live. Read-only, anon and signed in. It may not be live yet: a missing function is a normal peek failure.
- accept_terms_v1 via `acceptTerms()` in src/lib/termsConsent.ts: never throws, has its own time limit.

## Files
- the drawing's files (ClaimDoor.tsx, JoinPage.tsx, DoorPanel.tsx, TicketPickerB1.tsx and their tests)
- src/modules/organiser/claim-link/claimLinkApi.ts (peek call, same untyped-rpc pattern as redeem)
- src/pages/AuthCallback.tsx if needed for item 4
- a source check test for item 5

## What to build
1. Claim door, signed in on arrival: peek first. live shows "Is this you?" with the page name. mine, used, revoked, expired, owned, invalid, off show today's screens for that answer at once, with no confirm. Peek fails or takes over 2.5 s: confirm says "this page". Redeem only on "Make this mine"; the button is off after the first tap. A redeem failure leaves the link unused and allows another try.
2. A typed code on the claim page still takes the page with no extra tap.
3. Ticket box and invite page: a typed code records acceptance with `acceptTerms()`, after the account swap, on both the `codePassed` path and the older `checkCode` path. A recording failure never blocks sign-in or checkout.
4. Ticket box: both `signInWithOtp` calls get an `emailRedirectTo` through /auth/callback back to this ticket page, so a buyer who taps the emailed link is recorded too and lands on the ticket page, never in the profile questions. Not plain `mode=signup`. Recording must not depend on an env switch.
5. Source check: every `signInWithOtp` caller in src (createUser is often a variable) has the terms line plus `acceptTerms()`, or sits on a named exception list with the reason (old ClaimLinkPage screen).

## Tests (each red on unfixed code first)
- Opening a claim link signed in makes zero redeem calls.
- Each peek state shows its screen; peek failure and timeout show "this page".
- "Use a different email" leaves the link unused and shows the email step; a failed sign-out says "We could not sign you out. Try again."
- A typed code on ticket box and invite records acceptance once; a refusal still continues.
- Emailed link from the ticket box: ends on the ticket page, acceptance recorded, also with the sign-in switches off.
- A new signInWithOtp caller without a terms line fails the source check.

## Rules
- Never run `gh api`. Read files with git.
- Typed email and code are never lost on any error.
- Nothing spills sideways at 320.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: ticket, invite and claim start at the email step as drawn.
- No signal: today's error line; typed input kept; claim link stays unused.
- Reload or Back: confirm shows again, nothing used; after "Make this mine", success again.
- Second save: repeat acceptance is ignored by the server; "Make this mine" is off after one tap.
- Account type: helper, partner, admin, teacher or DJ account gets the same confirm and can use a different email.
- Off or not loaded: peek missing shows "this page"; organiserDoor off keeps the old claim screen unchanged.
