# Sign-in doors, three fixes before switch-on: handover

Ticket dt_86ab116e4268, branch `claude/signin-doors-fix1`, PR #3608. Done: all three fixes in the brief. Left: paste the text below the line into the PR description (this session could not edit it: `gh pr edit` is refused here and `gh api` is ruled out), then a phone test with a real emailed code.

---

## Summary
- **Terms line:** on the code step of the front-door look (claim link, add-events) "Entering the code confirms you agree..." now has the terms colour of `SignInPanel` (#6b675f, 13px) on the white page. Switch on only. Words and terms recording are unchanged.
- **Team invite opens at the top.** Cause: a kept scroll position, not autofocus. The screen with the "Yes, that's mine" button and the email step share one address and one step, so nothing reset the scroll; the page is exactly 60px taller than the phone screen. "Yes, that's mine" now goes to the top. The switch-off screen did the same, so it is fixed for both.
- **Wrong or expired code:** team invite, claim link (both looks), add-events and start-organiser use the words of the other doors, from one export, `signinDoorsWrongCode`. No tries count and no lock.

## Behaviour to know about
- Wrong: "That code is not right. Check the latest email." Expired: "This code has run out. Codes last a few minutes." The server answers both the same way, so the time since the send decides, as on the other doors. After a reload that time is not known, so the code counts as wrong.
- The words were never in `SignInPanel.tsx`; they live in `src/lib/signInWords.ts`, so the export is there and `SignInPanel.tsx` is untouched.
- `/start-organiser` has no "Entering the code..." line of its own. With the front door on it redirects to `/add-events`, which has the fix. With it off the page is dark and its terms line is light on dark, so it was left alone.

## Scope
- 4 source files and 5 test files (plus this note). `ClaimLinkPage`, `ClaimDoor` and `SelfSignupPage` needed no edit: they get the fixes through `EmailCodeProof` and `CodeStep`.
- `Door.test.tsx` pins the bytes of `EmailCodeProof.tsx`; the pin is updated with a note. Four old assertions held the old wrong-code words by their first few letters; they now check the full new words, as the brief asks.

## Verified on real data
- Shapes surveyed: read-only counts on production, team invites: 30 in all, 16 used, 7 expired, 6 revoked, 1 open (tied to an email and a person). No personal data read, nothing written.
- Checks run: tests for all three fixes, 11 of them red on main's code and green here; tsc run on 66f1d2822: 0 errors; knip, mojibake, dancer-area isolation, legacy tables and RPCs, file integrity and byte-order checks pass; `walk-organiser-doors` with the front door on (sign-in switch off) 34 passed, 3 skipped; phone suite `invite-join` 56 passed. Full unit suite: 42,789 passed, 16 failed plus one file that could not load, none from this change (10 and that file need a live database key; 5 in `integrityCouldNotRun` fail the same on main; 1 account-delete snapshot timed out under load and passes alone). Red with the same output on main: 7 lint links (no-social-word, architecture, rpc-typing, years-dancing and its self-test, wallclock-brand, journey-grid), check:images, and the build checks for bundle budget, first-load requests, chunk cycles and lazy CSS. Production-build smoke: 41 passed, 32 failed, the same 32 as main in this sandbox.
- NOT verified: a real emailed code or a real sign-in on any door; the first-load request and bundle budgets (those checks cannot measure this build here); the rest of the e2e and phone suites, SEO, Lighthouse and page-weight checks (left to CI; this session cannot read the CI results).

## Phone QA
- Sizes checked: 390x844, 390x560 and 320x568 in Chromium with faked network answers.
- Walked: team invite (switch on and off) scrolled to the bottom, then "Yes, that's mine": 60px scrolled before, 0 after, invite chip visible; email, code and wrong code on team invite, claim link in both looks, add-events and start-organiser with a long email. Nothing spills sideways.
- Not verified: a real iPhone or Android phone, including the keyboard and code autofill; the Vercel preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAeQowyUFwBtxbrELm
