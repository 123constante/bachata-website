# Handover: going faces C (screen) -- dt_0d80be289973

Branch `claude/going-faces-c-ui`. PR body (in the PR) has the full Verified / Not verified / spec match list.

## Done
- New RPC wrapper `fetchNightsGoingFaces` (get_nights_going_people_v1), hook option `useNightGoing({ faces: true })`, `useNightsGoingFaces`.
- Event page faces tile + line (blurred placeholder names signed out), `GoingSheet.tsx` (gate signed out, names + dancer links signed in, initial = no link). `EveryoneGrid.tsx` deleted.
- Tests: `src/modules/going/__tests__/goingFaces.test.ts` (line per count 0/1/2/3/5/6/200/201, parse, who reads which function), `tests/client/rsvpBlock.test.tsx` (new function only, sheet signed in/out, close/scrim/back, cancelled).

## INVENTORY (short; readers of the going counts)
- get_nights_going_people_v1: RsvpBlock.tsx (useNightGoing faces:true), GoingSheet.tsx (200-row read).
- get_nights_going_v1 (unchanged): CalendarGoingFeed.tsx / EventCalendar.tsx, FestivalHubGoing.tsx + festivalHubNights.ts, GoingPeople.tsx (festival hub), BentoPage.tsx (mention).
- get_my_event_going_v1 / get_my_series_going_v1 (organiser, unchanged): useMyEventGoing.ts, OrganiserGoing.tsx.
- get_my_going_v1 (dancer app lists, unchanged): useMyGoing.
- GAP: dancer-app nightsGoing/homeGoing cannot show the bigger number without a DB change. Coverage: not a full file:line audit (context limit).

## Left / next steps
1. 390x844 + 360x640 browser walk on the Vercel preview (blocked here: proxy denies *.vercel.app; /event is SSR so local mocks cannot reach it). Write the e2e check the brief asks for.
2. Owner: the app has no Google or WhatsApp sign-in; both gate buttons open /auth sign-up. Keep labels or change?
3. Regenerate Supabase types for get_nights_going_people_v1.

## Status
- PR #3493. tsc run on a2f5efd: 0 errors in branch files (25 repo-wide, baseline 106).
- Stopped at the context limit: PARTIAL (browser walk + e2e check not done).
