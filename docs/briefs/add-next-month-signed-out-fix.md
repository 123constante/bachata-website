# Brief: fix(organiser): a failed background re-read must not swap away the Add next month sheet (P527, round 2)
Brief-version: 2
Branch: claude/add-next-month-signed-out
Fix-of: #3538
Lane: normal, Sonnet. Repo 123constante/bachata-website. One push to the existing PR.
Size: 3 files, 40 lines
Design: none (db/docs/ci)

Do not run `gh api`. Read this brief with `git fetch origin brief/add-next-month-signed-out && git show FETCH_HEAD:docs/briefs/add-next-month-signed-out-fix.md`.

## Goal
After the signed-out line shows, switching app or tab and back (focus refetch, live defaults retry 1, staleTime 60_000) swaps the sheet for "We couldn't load this event" and loses the typed date. Proven by review run.

## Cause
`cancelQueries` leaves the query invalidated, so the next focus or reconnect refetches, fails, and `WorkspaceGate` (`src/modules/organiser/p3/screens/EventPage.tsx`) renders its error on `isError` even though it holds data.

## What main lacks
- extends: WorkspaceGate keeps rendering children when `ws.data` exists and the error is neither an access refusal nor not-found (both the flag path and the plain path). With no data, behaviour is unchanged. -- grep: WorkspaceGate
- extends: AddMonthSheet saves its draft when `signedOut` is caught, not only on the "Sign in again" tap, so an auth redirect keeps it. Reuse the existing save used by that tap; if that save already runs in the catch, say so and change nothing. -- grep: signedOut

## Files
- src/modules/organiser/p3/screens/EventPage.tsx
- src/modules/organiser/p3/screens/AddMonthSheet.tsx
- src/modules/organiser/p3/screens/__tests__/addMonth.screen.test.tsx

## What to build
1. Test first: signed-out save, every later `admin_event_workspace_p5` read refused, then a focus refetch (React Query `focusManager`, live client defaults). Expect sheet open, signed-out line, `p3-month-signin`, typed values kept, no load error. Run it against the current branch head and see it fail.
2. Test: signed out leaves the draft in storage without tapping "Sign in again".
3. Test: access refusal and not-found still show their own screens; a first load that fails still shows the load error.
4. Fix as above. No new copy, no layout change.
5. Other screens use WorkspaceGate: run their tests; if one expects the error screen over held data, say so at the top of the PR body and do not weaken it.
6. Files over 2 KB go through scripts/safe-edit.py.

## Do NOT touch
monthFailure, copy strings, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) with no TO FILL left; CI green; last commit subject ends with the [worker-done ...] marker.
