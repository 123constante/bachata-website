# Brief: venue add photo retry: in-flight tests + late photo after close
Brief-version: 2
Branch: feat/venue-add-photo-late (non-claude/ so Vercel builds a preview)
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, 120 lines

## Goal
Close open problem P246 (review r1 of #2545, `docs/review/2545-r1.md` on branch `claude/review-2545-r1`, findings 1-3; read it first): pin the in-flight upload reuse with tests, and attach a late photo when the sheet was closed. Owner approved ("build this", 2026-11-28). The sheet is LIVE for everyone (`VITE_ENABLE_VENUE_ADD` on): keep the change minimal.

## What main lacks
- test d2: Try again tapped while the first upload still runs -- grep: Try again while upload still running
- test e: rejected upload clears the in-flight entry -- grep: rejected upload clears
- late attach after the sheet is closed -- grep: lateAttach

## Files
- src/modules/organiser/shared/VenueAddSheet.tsx
- src/modules/organiser/shared/__tests__/venueAdd.test.tsx

## What to build
1. Test d2, titled "Try again while upload still running" (`venueAdd.test.tsx`, next to test d ~line 881): saved venue, `uploadVenuePhoto` hangs, pass 45.5 s -> photo-failed card -> tap "Try again" BEFORE the hung upload resolves -> then resolve it with url U and pass 100 ms. Expect `uploadVenuePhoto` called exactly ONCE and `setVenuePhoto` called with U. Must FAIL if `inFlight.current.get(v.id)` in `attachPhoto` is replaced by `undefined` (say in the PR body that you ran this mutation).
2. Test e, titled "rejected upload clears the in-flight entry": first upload REJECTS with a plain `Error` (not a FlyerError) -> photo-failed card -> tap "Try again" with `uploadVenuePhoto` now resolving U. Expect `uploadVenuePhoto` called twice and `setVenuePhoto` called with U. Must FAIL if the reject handler at `VenueAddSheet.tsx` ~line 134 no longer deletes the map entry (run that mutation, report it).
3. `VenueAddSheet.tsx` `attachPhoto`: add a small helper named `lateAttach`; when the upload times out AND the sheet is already closed (`closed.current` true), chain on the same in-flight promise: when it resolves, call `setVenuePhoto(v.id, url)` once (best effort, swallow errors, no state set). This covers both "closed mid-save" (`walkedAway`) and "closed while the photo was uploading". The open sheet keeps today's behaviour (photo-failed card, Try again reuses the promise). No second upload ever.
4. Test f: start a save with a photo, close the sheet while `uploadVenuePhoto` hangs, pass 45.5 s, then resolve with U and pass 100 ms. Expect `setVenuePhoto` called with U, `uploadVenuePhoto` called once, and no React state warning. Must fail on main.
5. Leave finding 4 (Skip photo during upload = orphan, organiser's choice) alone.
6. Run locally `npm run test:unit` (full), `npm run lint`, `npm run typecheck` (NOT `npx tsc --noEmit -p .`, which checks nothing here), `npm run build`; report each honestly in the PR body. Known unrelated failures on main: name the files and say they fail on main too.
7. Tests-only plus one small logic change: no screen changes, so delete the Phone QA section; keep "Verified on real data" with an honest NOT verified.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
