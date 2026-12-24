# n+1 job B: website repo, no database change

Brief-version: 2

## What main lacks
- one organiser_unclaimed_teachers_v1 read for all teacher rows. -- grep: useUnclaimedTeacherIds
- removal of the uncalled per-series analytics code. -- grep: analytics-v2-removed

Owner asked to find and fix every n+1 query and chose "Build this: all of it". Nothing anyone sees changes: same data, same words, same errors, fewer round trips. One PR, push once, run your own targeted tests plus typecheck and lint before that push, no follow-up PR for your own mistakes. Never merge, approve or apply. Never use --no-verify. In the PR body give request counts before and after per place.

Size: 6 files, 300 lines
Design: none (nothing visible changes)

## Deliverables
1. The session sheet "not claimed" teacher rows under src/modules/organiser/p3/v2/ (TeacherRow in SessionSheetV2.tsx or UnclaimedTeachers.tsx, grep organiser_unclaimed_teachers_v1) call that RPC once per teacher. The RPC already takes a list of ids (max 50). Read once in the parent for all ids, sharing the existing all-ids read in NightBody if it fits, with a React Query key such that invalidation after invite or claim still refreshes. Over 50 ids: split into calls of 50. The read stays silent on error as today.
2. src/modules/organiser/p3/data/analyticsV2.ts (around lines 108 to 140): the per-series organiser_analytics_v2 function has no caller. Prove that with grep, then delete the dead code, its now unused imports and its tests.

Another job changes other organiser screens later; touch only what these two need.

## Done when
A test proves the same rows show "not claimed" with one request for many teachers; the build passes without the dead code.

## Files
- src/modules/organiser/p3/v2/SessionSheetV2.tsx
- src/modules/organiser/p3/v2/UnclaimedTeachers.tsx
- src/modules/organiser/p3/data/analyticsV2.ts

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: no request, as today.
- No signal: rows show as today when the read fails; typed input is kept.
- Reload or Back: cached answer refreshes as today after an invite is sent.
- Second save: n/a because this job only changes a read.
- Account type: the RPC keeps its owner, manager and admin rule; nothing widened.
- Off or not loaded: empty teacher list makes no request.
