# Handover: sign-in popups, PR 2 (the email box)

Ticket dt_4a1abbe95642, branch `claude/signin-popup-p2-box`, PR #3593 (opened by the repo bot).

- **Done:** everything in the brief, behind `VITE_ENABLE_SIGNIN_POPUP` (off).
- **Left:** the PR title and description. This session cannot edit a PR (`gh pr edit` is refused, `gh api` is banned by the ticket), so the bot's TO FILL lines are still there. Paste the text below; it passes both label checkers.
- **Left:** the preview URL (not readable from here), and the "NOT verified" lines below.
- **Known gap:** the event page holds each popup's own tap. If "I'm going" was sent, the page reloaded, and the person then signs in through the dance-level popup, the going tap can save before the level hand-over ends. It only matters with a second email.
- **Red on main too (same output):** bundle-budget, lazy-route-css, chunk-cycles, rpc-typing, wallclock-brand, lint:architecture, strict images (29 there, 29 here), and in the lint chain also years-dancing-formatter and journey-grid. `check:first-load-requests` cannot measure here; the build's own import graph was compared instead.
- **Unit suite:** 17 tests fail here and on clean main: 12 need the live database, 5 are `integrityCouldNotRun`.
- **Git hooks:** this clone ignores `.githooks` (files not executable), so no hook ran on commit or push. The checks were run by hand.
- tsc run on the last code commit: 0 errors in branch files.

## PR description

## Summary
- A signed-out visitor who taps "I'm going", a dance level, a festival's going button or "who's coming" types the email and the code inside the popup and stays on the page.
- Behind `VITE_ENABLE_SIGNIN_POPUP` (flag `signinPopup`, expires 2027-01-07). Off = today's popups and buttons.
- After a good code the page goes through `/auth/callback`, so claims, sign-up questions, finish-profile and the return run unchanged. The remembered tap is saved only after that.
- Over the brief's size: 1,000 lines asked, about 1,200 added, about half of it tests.

Decisions to check:
- Outside the brief's file list: `BentoPage.tsx` (passes the event name), `FestivalHubGoing.tsx` and new `FestivalHubSignIn.tsx` (the hub never saved a remembered tap, so the tapped festival is now saved on return).
- A festival or event over several days shows its dates ("8 to 10 January"), as drawn, not start and end times.
- "Who's coming" shows the night card, as drawn.
- Three changes inside the copied box: the logo loads by URL (an import added one first-load request to every page), the email field is read-only instead of disabled while sending (Enter did nothing after a failed send), and `SignInStep` is no longer exported (knip).

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-24. Upcoming nights 2,048: 27 with no start or end time, 860 not starting on the hour, 6 longer than 20 hours, 0 ending before they start. Festivals 12: all over several days, all with a name and an end date.
- Checks run: 40 new tests (every failure in the brief, both holds, account swap, J3) and 1,883 tests in the touched areas; tsc 0 errors; knip, mojibake, dancer-area isolation; 11 e2e smoke tests (auth and going faces); first-load requests per route the same as main.
- NOT verified: a real email and code against production, a real event address, a real account swap, iOS code autofill on a phone, the Vercel preview, the rest of the e2e and phone suites (CI runs them).

## Phone QA
- Sizes checked: 390x844 and 320x640, switch on, with a made-up server.
- Walked: going (email, refused email, code, wrong code, locked, new code, finishing, hand-over), dance level, who's coming, festivals. Nothing spills sideways, every button in the box is at least 44px high, no new history entry.
- Not verified: a real phone, and the on-screen keyboard over the box.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAnzVghxJMoEWF9gZ9
