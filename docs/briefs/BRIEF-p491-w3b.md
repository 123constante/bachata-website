# P491 W3b: wire the question screens into /finish-profile

Size: 5 files 400 lines (tests and docs not counted)
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc (spec on the branch: `docs/design/setup-profile/SPEC.md`)
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w3b.md`.

## Files
`src/modules/setup-profile/setupMarker.ts` (new), `SetupProfileScreens.tsx`, `setupProfileApi.ts`,
`src/pages/FinishProfile.tsx`, `src/components/AppChrome.tsx`.

## Marker
`setupMarker.ts`: localStorage key `setup-profile:started:<userId>`, value the tap's outcome
(`restore` or `create`). read / write / clear, each in try/catch. No imports from the screens (AppChrome uses it).
- The tap writes it (replaces `SETUP_STARTED_KEY` in sessionStorage; delete that constant). Outcomes
  `contact` and `self_delete` write nothing.
- If storage is blocked, the flow must still continue in this tab (keep it in memory too).

## /finish-profile with the marker set
1. Profile incomplete: render `PosterQuestions` as a full page (no GlobalLayout, no other chrome) with the
   same `missing`, `profileId`, `prefill`, `refetch` that `Dancer4Flow` gets. Same for gated and not gated.
2. Back on question 1 (`onBackFromFirst`): show the Welcome screen again. Its button goes back to the
   questions and writes nothing. "Not now" / "Back to the calendar", "Not you? Sign out" and
   "Account settings" work as today. Give `SetupProfileScreens` a prop for this; do not call the setup
   RPC again. Lead: restore = `restoreLead(missing)`, create = `questionsLead(missing)`.
3. Profile complete: keep today's `done` body for now (W3c adds the "You're in" screen). Do not clear the
   marker anywhere in this slice.
Without the marker nothing changes: a half-done profile keeps today's screen.
The marker is per user: another account in the same browser must not see these screens.

## Chrome
`AppChrome`: on /finish-profile, signed in, marker set and profile incomplete: no FocusHeader, no spacer,
no flash of either while the gate loads.

## knip
Stop exporting `gatedLead`, `questionsLead`, `restoreLead` and `SetupOutcome` if nothing outside their file
imports them. `npm run knip` (or the CI command) must be clean on this branch.

## Tests
Table test in the existing `src/pages/__tests__/FinishProfileNoProfile.test.tsx` (or beside it):
tap writes marker; incomplete + marker shows poster questions; incomplete without marker shows today's form;
remount (closed tab) resumes at the first missing field; Back on Q1 shows Welcome and its button returns
without a second RPC call; other user's marker ignored; storage throwing still continues; contact /
self_delete write no marker.
Run the unit tests, `npx tsc`, knip and the lint chain; report any red with its output.

Handover: `docs/handover/p491-w3b.md`, 15 lines max, with "Not verified".
