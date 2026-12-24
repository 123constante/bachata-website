# Sign-in doors PR 3 of 3: handover

Ticket dt_698e2ffefc04, branch `claude/signin-doors-p3`, PR #3606. Done: everything in the brief. Left: paste the text below the line into the PR description (the session could not edit it: `gh pr edit` is refused and `gh api` is ruled out); both body checkers pass on it. Then a phone test with a real emailed code before the switch goes on.

tsc run on 492ca614c: 0 errors in branch files.

---

## Summary
- Team invite, claim link (both looks), add-events and start-organiser show their email and code steps in the cream box (`SignInPanel`), behind `signinDoors` (`VITE_ENABLE_SIGNIN_DOORS`). Off = today's screens.
- Each door keeps its own send, bind, verify and terms recording. `DoorPanel` is a small lazy wrapper that fills in the panel's unused props.
- `EmailCodeProof` is cream only when a caller passes the new `cream` prop: claim link, add-events and start-organiser. The signed-in screens do not pass it.
- Signed-out going words follow the same switch. `BOX_COPY.signIn` was never read, so it is deleted.

## Behaviour to know about (switch on only)
- Claim link, today's look: one tap on "Email me a code" now sends it. Today it takes two taps on two buttons with the same words.
- A code that could not be checked (no signal) stays in the boxes with "Try again". A wrong or expired code empties them.
- "Use a different email" is hidden while a code is being checked, so nobody is signed in as the address they just left.
- Email step buttons are always tappable and a bad address shows a message (today two doors grey the button out).

## Scope
- 18 files against the brief's 15: `goingState.ts` picks the going words (`goingCopy.ts` must have no imports), its test, and the checksum pin in `Door.test.tsx`.
- `Door.test.tsx` pins the exact bytes of `EmailCodeProof.tsx`. The brief changes that file, so the pin is updated with a note, as earlier PRs did. No assertion was loosened.

## Verified on real data
- Shapes surveyed: read-only counts on production. 30 team invites: 16 used, 7 expired, 6 revoked, 1 open (email-bound and person-bound). 226 accounts: none without an email, none anonymous, longest email 57 characters, 11 over 35.
- Checks run: 34 new door tests (wrong or expired code, resend wait, failed send, no signal, double tap, reload mid-code, signed in elsewhere, storage blocked, Enter, autofill, switch off); full unit suite; tsc run on 492ca614c: 0 errors in branch files; knip, mojibake, dancer-area isolation, legacy tables and RPCs, production build; `walk-organiser-doors` with the front door on and this switch off: 34 passed, 3 skipped. Already red on main, same output: rpc-typing, wallclock-brand, lint:architecture, bundle-budget, chunk-cycles, lazy-route-css, and 17 unit tests (live contract tests and integrityCouldNotRun) in this sandbox.
- NOT verified: a real emailed code or a real sign-in on any door; the first-load request budget (it cannot measure this build here, nor main's); the full e2e smoke suite (left to CI); the "too many tries" lock, which none of these doors has.

## Phone QA
- Sizes checked: 390x844 and 320x640 in Chromium with faked network answers.
- Walked: all five screens (invite, claim link in both looks, start-organiser, add-events) through email, code, wrong code and no signal with a 55-character email. Nothing spills sideways, one send each, the first box takes the focus.
- Not verified: a real iPhone or Android phone, including iOS code autofill and the keyboard.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiE2k4tNZabUJ6Mg6Sr
