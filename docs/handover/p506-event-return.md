# Handover: P506 event sign-up asks profile questions [dispatch-ticket:dt_ff3271df2321]

Branch: claude/p506-event-return. The PR is NOT opened by the worker: gh api is forbidden by the routine, and gh porcelain is refused here. Next step: open a PR from this branch to main, using the body below (both PR-body checks exit 0 on it).

## Done
Everything in the brief, steps 1 to 6, plus tests. See the body below.

## Left / next steps
- Open the PR and paste in the Vercel preview URL.
- /code-review was not run in this session (context budget). Its single review round is still owed before merge, because this touches the sign-in area.
- Owner phone test with the three flags on in Preview.

## PR body

## Summary
P506: a dancer who signs up from an event page (returnTo = `https://<label>.bachatacalendar.co.uk/...`) now answers the profile questions before going back to the event. Behind a new switch, `flags.eventSignupQuestions` (`VITE_ENABLE_EVENT_SIGNUP_QUESTIONS`, default OFF, remove by 2027-01-20). It works only when that switch, `dancerSignupPoster` and `signinHint` are all on (`eventSignupQuestionsActive()`). With the switch off, behaviour is the same as today.

- **Bridge page** `/event-return?to=<event URL>` (`src/pages/EventReturn.tsx`). It runs `sanitizeEventReturnUrl` and then `leaveForEvent`. If the URL is invalid or missing, or the switch is off, it goes to `/` (replace). It shows a spinner only. It is registered in AnimatedRoutes, `catchallClientPaths.ts` and `app/lib/eventRootForward.ts` APP_PATHS (the route-sync test requires that last one). One builder (`eventReturnBridgeHref`) and one recogniser (`eventReturnFromBridge`) live in `src/lib/authRouting.ts`.
- **AuthCallback**: when the switch is active and the flow is a sign-up, not an organiser sign-up, the account's first sign-in, with an event return, it does this: removes the pending-returnTo stash, awaits `termsSave`, calls `clearPostLoginPrompt()`, and lands on `appWelcomeHref(bridge)`. This goes through the new `landAt()`, which never wraps a URL twice, so the URL is `/app/welcome?returnTo=<bridge>` whether or not `posterWelcome` was already true. The "Already listed?" Continue button now calls `landAt(alreadyListedTo)`. With the switch off this is the same as before, because that screen only shows when `posterWelcome` is false.
- **`navigateToSignedInFallback`**: when active, a `signup` with an event return goes to the event instead of `/`.
- **`navigateToSignInFallback`**: when active, a `signup` with an event return retries as `mode=signup` with the same returnTo. **Auth** now shows the callback-error message on the sign-up tab in that case. Before this change, only the sign-in tab showed it.
- **`onboardingEndLabel`**: a bridge end reads "Back to the event". No question screen changed, and there is no early way back.
- **DancerAreaGate**: when active, a refused `/app/welcome` whose returnTo is a bridge goes to the bridge instead of `/account`.

Preview: the Vercel API is blocked from this session's network, so the worker could not read the preview URL. The Vercel bot comment on this PR has it.

### Journeys with tests
These are in `tests/client/p506EventSignupQuestions.test.tsx` and `tests/client/p506AuthSignupRetry.test.tsx`:
- Typed code and e-mailed link, new dancer from an event: lands on `/app/welcome?returnTo=<bridge>` with no `location.assign`. The stash and the finish-profile hop are cleared. The same URL results when posterWelcome was already true, and when "Already listed?" Continue is used.
- End button label "Back to the event" (with the switch off, "Continue"). The bridge assigns the SAME event URL (path and query).
- The bridge survives `/app/welcome`, `onwardReturnTo` and `onboardingEnd`. A reload or photo hand-off keeps it because it is the URL's own returnTo. This is a helper-level test, not a screen walk.
- An e-mailed link on another device that lost returnTo: no bridge, today's landing.
- Sign-IN from an event, for an account that is complete and for one that is not: straight back to the event. A sign-up on an existing account (not a first sign-in): today's event return.
- Organiser sign-up from an event: no bridge.
- Tampered `to`: other host, http, userinfo, port, reserved label (www), suffix host, empty, missing. None ever assigns; all go to `/`.
- `location.assign` throws: `/`.
- Switch off (and each companion flag off): today's behaviour, including the expired-link URL `mode=signin`.
- Gate refusal with a bridge: goes to the event. With another returnTo, or the switch off: `/account`.
- `/auth`'s own signed-in redirect: while the code step is up (`magicLinkSent`), a session does not leave for the event. It cannot leave before the callback, so no fix was needed.

### Did not match the brief
- The route-sync test `app/lib/eventRootForward.test.ts` also needed `event-return` in `app/lib/eventRootForward.ts`. That file is outside the brief's file list; it is a one-word route registry change.
- Logged-out visitor and admin journeys: the new code runs only inside the callback, after a session exists, and only for a sign-up's first sign-in. They have no dedicated new test. They are covered by the existing suites, which pass.

## Verified on real data
- Shapes surveyed: none read from the DB. The change is routing only: no DB, no stored data, no RPC. The event URL shape is the production `https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=<uuid>` used by the existing signinHint tests.
- Checks run: 43 new vitest cases. Related suites all passed (279 files, 5946 tests). `tsc -p tsconfig.app.json`: 25 errors repo-wide (baseline 106), 0 in branch files. `npm run pre-ship`. `check:mojibake`. `check-flag-expiry`. Browser walk at 390x844 on a local dev server with the three flags on.
- NOT verified: a real sign-up with a real e-mailed link or typed code on prod auth, all the way through the questions and back to a live event subdomain. The `/app/welcome` end screen with a real session was not walked. No Vercel preview was walked (API blocked here).

## Phone QA
- Sizes checked: 390x844 (Playwright, local dev, flags on)
- Walked: `/event-return?to=<event URL>` left for the same event URL (path and query). `/event-return?to=https://evil.com/` went home. `/auth?mode=signup&callbackError=expired&returnTo=<event>` shows "That sign-in link has run out..." on the sign-up screen, with no horizontal scroll (scrollWidth 390).
- Not verified: the signed-in questions end button "Back to the event" on a phone (needs a real session). Ricky's phone test.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCgbqKc7p2hJxeNRx1

## Gate results (worker run)
- `npm run pre-ship`: every guard from check:integrity through check:dancer-area-isolation passed.
- test:unit failures:
  - The live-DB contract tests (eventViewCompat, latestEvents, publicEventPageLineup) failed with `fetch failed`, because this sandbox has no network access to Supabase. That is unrelated to this change.
  - `app/lib/eventRootForward.test.ts` (APP_PATHS sync) also failed. It is fixed in 9ebb920 and now passes, 21/21.
- test:e2e was cut off by the worker's 15-minute cap, so it is NOT verified locally. CI's e2e-smoke job is the gate for it.
- tsc run on 9ebb920: 0 errors in branch files (25 repo-wide, baseline 106).
- check:mojibake: clean. check-flag-expiry: passed. Both PR-body checks exit 0.
