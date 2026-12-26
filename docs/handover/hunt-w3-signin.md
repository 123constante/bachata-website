# hunt-w3-signin handover

PR #3742 (opened by the bot). Branch `claude/hunt-w3-signin`.

Done: B42, B43, B44, B45 (ticket box), B47, B48, one commit each. No PARTIAL.

Left:
1. **Paste the text below into PR #3742.** This session could not: `gh pr edit` needs GraphQL (refused) and `gh api` is banned by the ticket. Until then the PR still says TO FILL and cannot merge. Both body checkers exit 0 on this text.
2. B45: `EmailCodeProof` hosts other than `DoorPage` need their claim step traced and added.
3. Preview URL: not looked up, api.vercel.com is blocked from this sandbox.

tsc run on the final tree (app config and root config): 0 errors in branch files.
Git hooks did not run here (not executable in this clone); the checks were run by hand.

---- PR body ----

Sign-in finishes and never hangs: six fixes from `docs/briefs/hunt-w3-signin.md`, one commit each.

- **B42 fixed.** A used or run-out emailed link goes to `/auth` at once (was 9 s). A sign-up stays a sign-up and keeps the roles it stored; only the person's own tap on "Sign in" drops them. The "link has run out" line now shows on sign-up too.
- **B43 fixed.** One 15 s limit round everything after the session, so any stalled call still ends on the return address. A late answer never moves the person again. The account move has its own 45 s backstop. The global fetch timeout in `client.ts` was not added: it would touch every read on the site.
- **B44 fixed.** The locked or run-out button counts down "Send a new code in Ns". The wait is read off the clock, so a sleeping phone or a reload does not distort it.
- **B45 fixed for tickets.** A sign-in in the ticket box runs the profile claim, organiser-page claim and email copy. Payment never waits for it. A test fails when a new file calls `verifyOtp` without being listed. **Left:** `EmailCodeProof` (organiser claim cards, teacher claim pages) still does not claim by itself. `DoorPage` runs its own claim after it, and a second one would race it. A Stripe redirect that beats the claim request can still cut it off; the next sign-in repairs it.
- **B47 fixed.** If the session lands after the callback gave up, `/auth` sends it back through the callback, so claims, consent and roles run once. **Left:** someone who has already moved on from `/auth` when the session lands.
- **B48 fixed.** Back while the code is accepted no longer pulls the person away; the claims run in the background. A page that removes its own box because sign-in worked still gets the move.

**Files outside the brief's list, each named by its bug's own fix text:** `TicketPickerB1.tsx` (B45), `SignInPanel.tsx`, `SignInBox.tsx`, `MagicLinkConfirmation.tsx` (B44). 11 source files in all. About 740 added lines including tests (brief: 700).

**Tests changed, not loosened:** tests in six files asserted the old rules. "A locked box may ask at once" (hook, AuthCodeStep, AuthEmailFirst, signInDoor, signInPopup) is what B44 removes. "Sign-up ignores callbackError" (AuthCallbackNotice) is what B42 changes.

## INVENTORY.md
Screens: `/auth/callback`, `/auth` (door, poster, older form), on-page sign-in box, sign-in popup, emailed-code screen (3 layouts), ticket box code card.
Saves: code send, code check, consent, dancer claim, organiser claim, sign-in email copy, role choice.
Coverage: 6 of 6 screens and 7 of 7 saves have a test; the raffle layout of the emailed-code screen has no countdown test of its own.

No database change. No admin repo work needed.

## Verified on real data
- Shapes surveyed: read-only counts of production accounts by stored roles, user type, never signed in, unconfirmed email, linked admin profile, filled profile: 15 shapes, 243 accounts. 19 have a linked admin profile; 31 have signed in with no filled profile and 5 never signed in with none.
- Checks run: a new test per bug fails before and passes after. Unit suite 44247 passed, 17 failed; the same 17 fail on main in this container (12 need the live Supabase key, 5 find a TypeScript install they expect to be absent). Typecheck, knip, mojibake, dancer-area isolation, build and chunk cycles pass. Lint chain: 8 of 40 links red, all red on main too.
- NOT verified: a real emailed link or code against production; whether the live email template carries a link; bundle-budget, first-load-requests and lazy-route-css (red or unable to measure in this container, not compared with main); `/code-review` was not run.

## Phone QA
- Sizes checked: 390x844 and 320x640, no sideways spill.
- Walked: local app with a stand-in auth server. Used sign-up link to `/auth` with roles kept, three wrong codes to the countdown (both sizes); stalled account read leaves in about 16 s, Back during the consent save stays put (390x844).
- Not verified: a real phone, the Vercel preview (Vercel is blocked from this sandbox), the ticket box and the popup in a browser (tests only).
