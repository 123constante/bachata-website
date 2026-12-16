# Claim anyone W3: People waiting

Brief-version: 2
Branch: claude/claim-anyone-people
Size: 4 files, ~300 lines
Model: opus (admin claim links)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen)

## Goal
With `CLAIM_ANYONE_ENABLED` on, /admin/teachers-unclaimed lists every unclaimed person (not only teachers) with search by name or DJ name. Off: exactly today.
Read first (branch claude/claim-anyone-web, via gh api): `plans/FEATURE-claim-anyone.md`. Foundation already on main: `src/modules/teacher-claim/claimAnyoneApi.ts` and `claimAnyoneFlag.ts`.

## What main lacks
- new: list shows teachers only -- grep: AdminPeopleWaitingPage

## Inventory first
Write INVENTORY.md listing every screen case below and each test, and report the coverage count in the PR body. Do not commit it.

## Files

Only these:
1. `src/modules/teacher-claim/AdminPeopleWaitingPage.tsx` (new)
2. `src/modules/teacher-claim/__tests__/AdminPeopleWaitingPage.test.tsx` (new)
3. `src/modules/teacher-claim/AdminTeachersUnclaimedPage.tsx`: only make the default export render the new page when the switch is on; old body unchanged. Do not touch routes.
4. `src/lib/breadcrumbs/siteIa.ts`: add id 'admin.peopleWaiting' labelled "People waiting" (same path); leave the old entry. If the types or a test need one more file, say so in the PR.

## Screens
Build from `plans/spec-claim/`: list, lobo, loading, loaderr, empty, share, copied, rowerr, busy, noaccess, checking, checkerr (.md each; CSS, sizes and text exact, px sizes).
- Data: `fetchUnclaimedPeople(search)`; header count = total. First 200 rows only come back.
- Row: DJ name shown as "DJ name (display name)"; roles; city; photo / no photo; upcoming classes only for teachers. link_status open = "Link sent · re-make", expired = "Link expired". isPair = "Make by hand" disabled with the pair text.
- Copy link: reuse issueTeacherClaimLink and linkUrl from teacherAdminClaimApi; message from claimAnyoneMessage; navigator.share, cancelled or refused falls back to clipboard with "Copied". Both failing shows the row error, never a false "Copied".
- Non-admin or signed out: same gate as today.

## Done
`npx vitest run src/modules/teacher-claim` and `npm run lint` green; one PR, do not merge. Risk line: `risky (claim links), behind VITE_ENABLE_CLAIM_ANYONE off`.
