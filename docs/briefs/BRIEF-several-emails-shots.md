# BRIEF: several emails, screenshot spec (tests only)

Repo: 123constante/bachata-website. Work branch from fresh origin/main. Never run `gh api`.
Change NOTHING under src/ or app/. One new file: `tests/e2e/several-emails-shots.spec.ts` (400 lines max).
Do not add it to `test:e2e` or any CI list.

## Goal
Playwright spec that drives every website state of the "several emails" feature (switch `VITE_ENABLE_SEVERAL_EMAILS=true`, set by whoever runs it) at 390x844 with the server fully mocked, and saves one screenshot per state to `test-results/several-emails/<Name>.png` (viewport only, not fullPage, deviceScaleFactor 1). The pictures are compared pixel by pixel with a mockup, so use the data and names below exactly.

## How
- Reuse `tests/e2e/helpers/organiserFake.ts` (signed-in session) and the pattern in `tests/e2e/account-settings.spec.ts` (`page.route` mocks, `solid()` opacity fix).
- Find each RPC / edge function name and payload shape in `src/lib/signinEmails.ts`, `src/lib/accountSwap.ts`, `src/components/account/*`, `src/modules/dancer-app/screens/tickets/TicketsEmailEntry.tsx`. Mock all of them. No request may reach a real Supabase.
- Signed-in main email: `adriana.sample@hotmail.com`. Added / second email: `adriana.sample@gmail.com` (both mask to ad&bull;&bull;&bull;&bull;). Display name Adriana. "used" dates 15 Dec (main) and 8 Dec (second). Added date 16 Dec. Fix the clock (page.clock) to 2026-12-16 12:00 London, so "Added today" works.

## States (file name = state)
Main (list, one email) | TwoEmails | Remove (remove sheet open) | Removed | ListStates (list load failed) | ListLoading
AddType (empty) | AddSlow (send failed, typed email kept) | AddRefused (already on this account) | CodeWrong | CodeExpired | Added
Keep | Joining | JoinFailed | Refused (cannot join) | Joined (settings after join, notice shown)
SwapOpen ("Opening your account") | SwapFail
ChangeMain (full screen, empty) | DeleteNote (delete account page with 2 emails)
TicketsEntry (tickets tab, no tickets, "Have tickets under another email?") | TicketsAddType (the add screen opened from the tickets tab)

Each test asserts the state is really on screen (test id or exact text) before the screenshot, and asserts no sideways scroll. Hold a mocked request open (never fulfil) for loading states.

If a state cannot be reached with mocks, leave a `test.fixme` naming why, and say so in the PR body. Do not fake the DOM.

## Done
`VITE_ENABLE_SEVERAL_EMAILS=true npx playwright test tests/e2e/several-emails-shots.spec.ts` passes. Also set whatever other VITE flags the dancer-app tickets tab needs, inside the run instructions in a comment at the top of the spec. Open a PR; say which states are fixme.
