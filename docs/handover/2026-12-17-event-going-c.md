# Handover: event going C -- going saves itself after sign-in (dt_435d7aa68194)

Branch `claude/event-going-c` (from `claude/event-going`, A + B merged). No PR (brief: "Do not open a PR. Push the branch only.").
Brief: `brief/event-going:docs/briefs/BRIEF-event-going-c.md` sha 5db05563.

## Done
- `src/modules/going/goingIntent.ts` (new): stored intent `going_intent_v1` in localStorage = {eventId, occurrenceId, at, userId, profile}.
  Written ONLY by the tap on "Sign in to say you're going" (`RsvpBlock.tsx:309`); never read from a URL.
  Expiry: 2 h from the tap until the first fresh profile check; if that check says complete, 30 min from the tap;
  if it says unfinished/no profile (a new account), 2 h for good. Tied to the first non-guest account (auth listener
  SIGNED_IN binds; the hook binds on first check); another account clears it. Its own auth listener clears on SIGNED_OUT.
  `useGoingIntentAutoSave` (`RsvpBlock.tsx:271`) runs it through `useNightGoing`'s own `tap()` (set_my_going_v1) after a
  FRESH `fetchProfileCompletion` (staleTime 0, written to the gate's cache key), one check in flight per tab, no save while
  one is busy. Cleared on success, already going, night ended/cancelled/paused, or any refusal the box shows
  ("Couldn't save" + button stays, no silent retry). Server `profile_incomplete` keeps it and waits for the profile.
- `AuthPromptModal.tsx`: optional `onDismiss` (Continue browsing, X, Escape, tap outside); other callers unchanged.
- Knip: `EVERYONE_GRID_LIMIT`, `BoxSkeleton`, `Face`, `MUTED`, `GridOpen` un-exported. `check-knip`: 565 = baseline 565.
- `src/modules/going/__tests__/goingIntent.test.tsx`: brief cases 1-11 (13 tests, real useNightGoing, RPCs mocked).
- One review round (/code-review medium): 3 of 4 findings fixed (new-account 2 h window, dismiss by X/Esc, retry after
  server profile refusal); 4th is GAP-1 below.

## Sign-in return paths and the intent (subdomain note)
- In-app OTP (`AuthPromptModal` -> `/auth?mode=..&returnTo=` same origin): same localStorage, listener alive -> survives.
- Magic link / OAuth -> `/auth/callback` (`AuthCallback.tsx:254` may hop to the questions or `/finish-profile`, then
  `restoreTo` `:270`): same origin -> survives (full reload: no listener until the event page mounts, see GAP-1).
- Event subdomain (`<label>.bachatacalendar.co.uk`): the Going box's modal navigates in-app on the SUBDOMAIN origin, so the
  intent survives only if sign-in completes on that origin. Header sign-in from a subdomain goes to www
  (`GlobalHeader.tsx:113`, `Auth.tsx:143` eventReturnUrl) -> www localStorage has no intent -> no auto-save (safe;
  the dancer taps). Not forced via URL or cookie (brief).
- Email link opened in another browser / storage blocked: no intent -> no auto-save; button works (test 10).

## INVENTORY: Going box states (`RsvpBlock.tsx` `whosGoingBox`) x auto-save
| state | line | auto-save |
|---|---|---|
| skeleton (loading) | :114 | waits |
| cancelled (+ "You're going" flat) | :117 | clears, no save (test 6) |
| past / "You went" | :128 | clears, no save (test 6) |
| saving | :133 | busy: waits |
| going "You're going" | :134 | clears, no command (test 7) |
| paused / not live | :135 | clears, no save (test 6) |
| own list failed | :136 | waits (no save on unknown) |
| signed out / guest -> sign-in button | :140 / :142 | writes intent on tap; never saves (test 9) |
| Finish your profile / Set up my profile | :144 | kept, saved when complete (test 5) |
| error / rate limited | :148 | after an auto attempt: cleared, button stays (test 8) |
| can tap | default | fresh check -> one save (tests 3, 4) |
Coverage: 11/11 box states, 5/5 return paths, 11/11 brief cases tested. GAPs: 2.

## GAPs / Not verified
- GAP-1: after a FULL reload (OAuth/magic link) the sign-out listener exists only once an event page with the box mounts;
  a sign-out elsewhere in that load is missed, and the next account to open that night within the window is bound as
  "first". Closing it needs a listener at app start (AppChrome/AuthProvider), outside the brief's file list.
- GAP-2: an intent never checked lives 2 h (new accounts cannot be told apart before a check); a second NEW account on the
  same phone within 2 h, on the same night page, would be bound. Narrow; flagged.
- Not verified: browser walk at 390x844, real sign-in round trip (OTP / OAuth / magic link) and the subdomain path on a
  preview; real-data shape survey (no DB read was needed: no schema or RPC change); CI on the branch (no PR, so
  pull_request workflows do not run); Vercel preview URL not collected (no VERCEL_TOKEN used).
- Checks run: `npx tsc --noEmit -p .` 0 errors; `node scripts/check-knip.mjs` PASS; vitest going + event-page + components
  149 files / 2626 tests pass; eslint 0 errors in goingIntent.ts / its test / AuthPromptModal.tsx (RsvpBlock.tsx keeps its
  1 pre-existing set-state-in-effect error at the clock effect); `check:mojibake` clean.

## Next
- Owner/test-organiser walk (brief: risky stored-data release), then merge into `claude/event-going`.
- Decide GAP-1 (app-start listener) in a follow-up brief.

tsc run on 35b117e: 0 errors in branch files (code unchanged since; this commit is docs only).
