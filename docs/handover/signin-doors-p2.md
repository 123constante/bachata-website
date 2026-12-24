# Handover: sign-in doors, PR 2 (the card doors)

Ticket dt_aa740d2c0590, branch `claude/signin-doors-p2`, PR #3605. Behind `VITE_ENABLE_SIGNIN_DOORS` (flag `signinDoors`, off).

## State
- **Done:** everything in the brief. tsc run on 85727d2: 0 errors in branch files.
- **Left:** PR #3605 has the bot's TO FILL description. `gh pr` is refused in cloud sessions and the ticket bans `gh api`. Paste the title and text below; it passes both label checkers.
- **Left:** the preview URL (not readable from here).

## For PR 3
- An inline `SignInDoor` names its saved code step by `mode` plus a hash of `returnTo`. Give each door its own `returnTo`.
- Keep the box mounted from `onChecking(true)` to `onChecking(false)`, and treat the visitor as signed out (and not "resolving") in between.
- In tests, let the mocked `verifyOtp` answer a tick later and assert outside it: the hook catches anything thrown inside.

## PR title
feat(auth): the cream email box on the card doors, behind a switch

## PR description

## Summary
- The six card-door screens (class invite, teacher claim, teacher link in both variants, claim-anyone, ambassador link, door invite) keep their own information and show the one cream email box where their create / sign-in buttons are.
- Behind `VITE_ENABLE_SIGNIN_DOORS` (flag `signinDoors`). Off = today's screens and words; the box is not downloaded.
- The page keeps the box up while its own code signs in, so a claim, join or door accept runs once, after the return from `/auth/callback`.

How each door's create result is kept:
- **Class invite, teacher claim, teacher link, claim-anyone** use `mode=signup` and store the roles their create button stores: Dancer; plus Teacher on the teacher link when its create switch is on; plus the profile's own roles on claim-anyone. Only a new account's first sign-in records them, so a returning account's roles never change.
- **Ambassador link** uses `mode=signin`. Its address is not a "task" path, so a sign-up callback could send a returning organiser who opens the emailed link in another browser to organiser set-up. With the poster questions off, a new account here therefore records no "dancer" sign-up choice.
- **Door invite** uses `mode=signin` and stores no role, as its one button does today.
- With the poster questions off, an emailed link opened in another browser records no sign-up role: the box sends no account metadata.

Decisions to check:
- The claim page no longer says "Use the email or Instagram the organiser has for you, so we can match you", as the brief asks. The code review pointed out that someone using another email may now wait for a manual check without knowing why.
- Claim-anyone keeps its line "Create an account to take over this page", because the brief only swaps its two links.
- The saved code step of an inline box is now named per return address (a hash, no token stored), so one door never opens on another's code. This includes My tickets.
- An invite-only refusal on an inline box now shows the "Message us on WhatsApp" link its words point to.
- New small file `CardSignInDoor.tsx`: one lazy wrapper instead of six copies.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-24. 226 accounts (29 organisers, 63 with no stored user type), 168 with a recorded sign-up choice; 2 admin claim links (1 used, 0 open), 1 open teacher claim link, 0 ambassador joins, 0 door invites.
- Checks run: 76 new tests, every door by new and returning account, typed code and emailed link, with the real /auth/callback; they fail when the guards are removed. Full unit suite 42,667 passed, 18 failed: 17 fail the same on main (live database or sandbox access), 1 failed once under load and passes alone. e2e smoke 136 passed, 4 failed (ambassador queue x3, photo), the same four recorded on main in PR 1. tsc 0 errors; knip, mojibake, integrity, legacy and dancer-area isolation pass. Red with identical output on main: lint:architecture, rpc-typing, wallclock-brand, strict images, bundle-budget, first-load-requests (cannot measure), chunk-cycles, lazy-route-css.
- NOT verified: a real email and code against production, the emailed link end to end, a real account swap, the full `npm run lint` chain, the P3 and phone e2e suites (CI runs them), the Vercel preview.

## Phone QA
- Sizes checked: 390x844 and 320x640, switch on, made-up server, a 35-character name.
- Walked: all six screens: email step, double tap on send (one email), code step, wrong code, reload (code step again, nothing re-sent, no new history entry). Nothing spills sideways; every button in the box is at least 44px high.
- Not verified: a real phone, the on-screen keyboard, and code autofill.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEtsaEW9s4Lf79Qko9
