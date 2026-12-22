# BRIEF: P506 sign-up from an event page asks the profile questions, then returns to the event

Brief-version: 2
Branch: claude/p506-event-return
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.

## What main lacks
- A switch for asking event sign-ups the profile questions -- grep: eventSignupQuestions
- A relative bridge page that leaves for the validated event URL -- grep: event-return

## Files
- src/pages/AuthCallback.tsx
- src/pages/Auth.tsx
- src/lib/featureFlags.ts
- src/lib/accountRouting.ts
- src/lib/authRouting.ts
- src/components/catchallClientPaths.ts
- src/modules/dancer-app/gate/DancerAreaGate.tsx
- src/pages/EventReturn.tsx (new)

Tests, the AnimatedRoutes registration and flag registry files may be added as needed.
Size: 12 files, 450 lines
Design: https://claude.ai/artifact/MHffWGBQfWNmUFUugh2hBf (owner said "build this"; only visible change is the end button label "Back to the event" on the existing "You're in" screen)
Sign-in area: deep review follows. No DB, no money, no stored-data change.

## The bug
A dancer who signs up from an event page (`returnTo` = `https://<label>.bachatacalendar.co.uk/...`) has first name and city from the sign-up form, so `src/pages/AuthCallback.tsx` treats the profile as complete and leaves for the event at once. They never see `/app/welcome`.

## Switch
New `flags.eventSignupQuestions` = `VITE_ENABLE_EVENT_SIGNUP_QUESTIONS === 'true'`, default OFF, comment "Remove by 2027-01-20". Follow the repo's existing flag rules (types, registries, flag tests). The new behaviour is active only when this AND `dancerSignupPoster` AND `signinHint` are on. Off = today's behaviour exactly.

## Build
1. Bridge page at the relative path `/event-return?to=<event URL>`: run `sanitizeEventReturnUrl(to)`, then `leaveForEvent`; invalid or missing -> navigate "/" (replace). Show the standard loading spinner only. Register it in AnimatedRoutes and `src/components/catchallClientPaths.ts`. With the switch off it goes to "/". One helper builds the bridge href and one recognises it; use them everywhere.
2. `AuthCallback`: when active, AND the flow is a sign-up (`isSignupFlow`), not an organiser sign-up, `isFirstSignIn(user)`, and `eventReturn` is set: remove the pending-returnTo stash, await `termsSave`, `clearPostLoginPrompt()`, and land on `appWelcomeHref(bridge)`.
   - Trap: `land()` wraps its target in `appWelcomeHref` when `posterWelcome.current` is true, and `onwardReturnTo` drops `/app/welcome` paths, so passing an already wrapped href to `land` silently loses the bridge. The final URL must be `/app/welcome?returnTo=<encoded bridge>` whether or not `posterWelcome` was already true.
   - Keep the "Already listed?" behaviour: its Continue must end on that same URL.
3. `navigateToSignedInFallback`: when active and the mode is `signup` with an `eventReturn`, send the person to the event (today: "/"). Never a dead end.
4. `navigateToSignInFallback` (expired or invalid link): when active, the original mode was `signup` and there is an `eventReturn`, the retry URL keeps `mode=signup` (today `mode=signin`) with the same `returnTo`, so the retried link still asks the questions. Check `/auth?mode=signup&callbackError=...&returnTo=...` really shows the error message; if the sign-up tab does not show it, make it show the same message.
5. `onboardingEndLabel`: a bridge end returns "Back to the event". No other change to any question screen, and NO early way back to the event on the questions (owner removed it). The end button navigates to the bridge.
6. `DancerAreaGate`: when active, if the gate refuses `/app/welcome` and its `returnTo` is a bridge, go to the bridge instead of `/account`.

## Journeys that must each have a test
- Typed code and e-mailed link, new dancer from an event: ends on `/app/welcome?returnTo=<bridge>`, no `location.assign` yet.
- Bio skipped or filled: end button reads "Back to the event" and opens the SAME event URL (path and query).
- Photo hand-off and back, the first-sign-in hop to `/finish-profile`, and a reload mid-questions all keep the bridge `returnTo`.
- E-mailed link on another device where the link lost `returnTo`: `/app/home` (accepted).
- Sign-IN of an existing account from an event (complete or not): straight back to the event, unchanged.
- Organiser sign-up from an event, logged-out visitor, admin: unchanged.
- Tampered `to`/`returnTo` (other host, http, userinfo, port, reserved label): never leaves the event hosts.
- `location.assign` throwing: "/".
- Switch off: today's behaviour, including the expired-link URL.
- Also check that `/auth`'s own signed-in redirect cannot leave for the event before the callback runs during a sign-up; if it can, fix it inside the switch and test it.

Answers already typed must never be lost on any error. Do not add new error screens.

## Report
State in the PR which journeys have tests, and anything here that did not match the code.
