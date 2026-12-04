# Brief: Teacher share: fix review findings on #2846
Brief-version: 2
Branch: claude/teacher-share
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR (continue the open PR #2846 on this same branch; push new commits, do not open a second PR).
Size: 3 files, 120 lines

## Goal
Fix one important bug and four nits found in review of #2846 (teacher "Tell my students" share, flag teacherShare, OFF). Flag stays off. Original spec: docs/briefs/teacher-share.md on branch brief/teacher-share; keep every CSS value there. Owner-approved design (mockup, 4 shapes, 390x844): C:/Users/ecual/.claude/plans/MOCKUP-teacher-share.html; spec C:/Users/ecual/.claude/plans/FEATURE-teacher-share.md. Do not change the design.

## What main lacks
- no-shareable-events line in the share card -- grep: have no page to share yet

## Files
- src/modules/areas/shared/teacherShare.tsx (new)
- src/modules/areas/shared/RoleAreaPage.tsx
- src/modules/areas/__tests__/teacherShare.test.tsx (new)

(teacherShare.tsx and the test already exist on branch claude/teacher-share, not yet on main.)

## What to build
0. Write INVENTORY.md first: every field, state and option of today's /account/t page that these changes touch, each with file:line, in the PR body. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
1. IMPORTANT, teacherShare.tsx `TeacherShareCard`: flag on, line-up has events but none has a slug (`nextShareable` null, series.length > 0). Today the card says "2 events coming up" AND "No line-ups yet...". Fix: when `next` is null AND `series.length > 0`, show the line `These events have no page to share yet.` instead of "No line-ups yet..."; no "Tell my students"; "Edit details" stays the one big orange button (testid `edit-details`). The number still shows series.length. When series.length is 0 keep the existing "No line-ups yet. When an organiser adds you, they show here." line.
2. Nit (a), `shareEvent`: `navigator.share` currently gets `text` (which ends with the URL) AND `url`, so the link appears twice in some targets. Pass `text` WITHOUT the url line (eventName + date only, joined with \n) and keep `url`. The WhatsApp fallback keeps the full `shareMessage` (name, date, url).
3. Nit (b), `shareEvent`: on a non-AbortError share failure copy the full `shareMessage` (name, date, url) with `navigator.clipboard.writeText`, not the bare url; toast text stays "Link copied".
4. Nit (c), RoleAreaPage.tsx: the details card's Edit details button is orange while the line-up is pending/error then flips to a quiet link when it succeeds with events, causing a layout jump. Fix so there is no jump: while the line-up is loading or errored with the flag on, render the quiet-link form from the start (decided from the flag alone), and only the zero/no-shareable success state puts the big orange Edit details inside the number card (and the details card then has no second edit button). Keep testids: `edit-details` exists exactly once in every state.
5. Nit (d), tests (teacherShare.test.tsx): strengthen flag-off (assert no `teacher-share-card`, no `lineup-share`, and that `edit-details` is the PrimaryButton, not by absence of 'underline' only); make the AbortError test await the share promise fully (e.g. `await waitFor`/flush all pending promises) and assert no toast and no clipboard call; add tests for: events-without-slug shape (number shows, new line shown, no Tell my students, one `edit-details`), non-Abort error copies the full message, share text excludes the url while the url field is the event url.
6. Do not change any CSS value, flag default, or other file.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, LineupList.tsx, featureFlags.ts, any file not listed under Files. Do not flip any flag. Use HTML entities for punctuation in JSX.

## Done when
One push; PR body updated with "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
