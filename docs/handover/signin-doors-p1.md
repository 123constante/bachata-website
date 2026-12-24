# Handover: sign-in doors, PR 1 (/auth and My tickets)

Ticket dt_d9406eb20962, branch `claude/signin-doors-p1`. Behind `VITE_ENABLE_SIGNIN_DOORS` (flag `signinDoors`, off, expires 2027-01-07).

## For the two later jobs
- `src/components/auth/SignInDoor.tsx` is the box with the real sign-in in it. Load it with `lazyWithRetry`. Needed: `place`, `title`, `surface`. Optional: `reason`, `hint`, `button`, `consent`, `notice`, `returnTo`, `mode`, `createUser`, `signUpRole` (`{ role, roles }`), `hold`, `prefill`, `inviteHelp`, `onSent`, `onChecking`.
- It sends no account metadata (`user_type` and so on). The join page sends some today: add a prop if that door moves here.
- The page owns a signed-in visitor. Keep the box mounted from `onChecking(true)` until `onChecking(false)`, or it vanishes while it signs in (see `MyTicketsPage`).
- `consent={false}` shows no Terms line and records none in the box. With the poster flag on, `/auth/callback` still records terms for any sign-in without the "already recorded" mark.
- The words for each failure are in `src/lib/signInWords.ts`, shared with the popup.

## Known gap
With this switch on and `VITE_ENABLE_DANCER_SIGNUP_POSTER` off, a sign-in finished by the emailed link on a plain `/auth` records no terms (`AuthCallback` records only for sign-up or poster). The typed code records them. Turn this switch on together with the poster one, or change that line first.

## State
- **Done:** everything in the brief. tsc run on 08c04c521: 0 errors (no code changed since).
- **Left:** PR #3600 still has the bot's TO FILL description. `gh pr edit` is refused in cloud sessions and the ticket bans `gh api`. Paste the title and text below; it passes both label checkers.
- **Left:** the preview URL (not readable from here).
- This clone ignores `.githooks`, so no hook ran on commit or push. The checks were run by hand.

## PR title
feat(auth): one cream email box on /auth and My tickets, behind a switch

## PR description

## Summary
- A signed-out visitor on `/auth`, on any guarded page, or on My tickets sees one cream box: email, 8-digit code, in. There is no sign-in / sign-up choice.
- Behind `VITE_ENABLE_SIGNIN_DOORS` (flag `signinDoors`, expires 2027-01-07). Off = today's screens; the new code is not even downloaded.
- A good code goes through `/auth/callback`, so claims, sign-up questions, roles and the return run unchanged.
- `SignInDoor` is ready for the two later jobs (notes in `docs/handover/signin-doors-p1.md`).

Decisions to check:
- **Turn this on together with the poster sign-up switch.** With the poster switch off, someone who signs in on a plain `/auth` by the emailed link has no terms recorded. The typed code always records them.
- Outside the brief's file list: `AppChrome.tsx` (no site header above the box's own logo strip), `SignInPopup.tsx` (its error words and send guard moved to `src/lib/signInWords.ts`, now shared; the popup loads one more small file when tapped), and `src/lib/signInDoorTitle.ts`.
- Added to the drawn box: under the invite-only refusal, today's "Message us on WhatsApp" link and "Request access" button, because the words say "Message us".
- "Not now" and "Continue browsing" are not in the drawing, so they are not on the box. Back leaves the page.

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-24. 223 accounts: 4 with an unconfirmed email, 7 that never signed in, 61 with no stored user type, 29 organisers, 0 anonymous; longest email 57 characters, 21 over 30 characters.
- Checks run: 51 new tests (every line of the brief's failure list, switch on and off, both pages); full unit suite 42,582 passed, 15 failed for want of the live database or git access here, and the same 15 fail on main; e2e smoke 136 passed, 4 failed (ambassador queue, photo), and the same 4 fail on main; tsc 0 errors; knip, mojibake, integrity, flag expiry and dancer-area isolation pass; first-load files and weight per page compared with a build of main: unchanged. Red here with the same result on main: seven lint links, strict images, chunk-cycles, lazy-route-css, p3-refusal-reasons, bundle-budget, first-load-requests (cannot measure here).
- NOT verified: a real email and code against production, the emailed link end to end, iOS code autofill on a phone, a real account swap, an event's own address, the Vercel preview, the P3 and phone e2e suites (CI runs them).

## Phone QA
- Sizes checked: 390x844 and 320x640, switch on, poster switch on and off, with a made-up server.
- Walked: /auth with an expired-link message, invite-only refusal with a 61-character email, double tap on send (one email), code, wrong code, locked, reload (still locked, nothing re-sent, no new history entry), a different email, My tickets, and a guarded page. Nothing spills sideways and every button in the box is at least 44px high.
- Not verified: a real phone, and the on-screen keyboard over the box.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEbbzxSnm4TuVKDnYF
