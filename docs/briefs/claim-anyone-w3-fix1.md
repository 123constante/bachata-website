# Claim anyone W3 fix round 1 (review of PR #3353)

Brief-version: 2
Branch: claude/claim-anyone-people
Fix-of: #3353
Size: 3 files, ~120 lines
Model: opus (admin claim links)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen)

## Goal
Fix findings 1-5 in docs/review/3353-r1.md (branch claude/review-3353-r1). Switch off stays exactly as today.

## What main lacks
- changes: per-row busy state and kept link -- grep: busyIds

## Files
1. `src/lib/breadcrumbs/siteIa.ts`
2. `src/modules/teacher-claim/AdminPeopleWaitingPage.tsx`
3. `src/modules/teacher-claim/__tests__/AdminPeopleWaitingPage.test.tsx`

## Fixes
1. BLOCK: `admin.teachersUnclaimed` and `admin.peopleWaiting` share one path, so `siteIa.test.ts` fails. Remove `path` from `admin.peopleWaiting`.
2. Busy state is per row: finishing row A never re-enables row B while B is still working. No second link can be issued for a row that is in flight.
3. When the link was made but share or copy fails, do not say the link could not be made. Keep the made link and let the next tap share or copy that same link, without issuing a new one.
4. A refused issue because the profile is now claimed refetches the list.
5. "Page not found" and "One moment" sit where the spec puts them (`plans/spec-claim/noaccess.md`, `loading.md` on branch claude/claim-anyone-web).

## Done
`npx vitest run src/modules/teacher-claim src/lib/breadcrumbs` and `npx tsc --noEmit` clean for branch files. Each fix has a test. Push to claude/claim-anyone-people, do not merge.
