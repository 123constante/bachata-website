# Brief: Teacher dashboard: Tell my students share (flag teacherShare, off)
Brief-version: 2
Branch: claude/teacher-share
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 330 lines

## Goal
On /account/t (teacher only) add, behind flag `teacherShare` (OFF): a big "N events coming up" number, one big orange "Tell my students" button that shares the soonest event's link, and a share icon on each line-up row. Look and share only: no DB change, no tracking, no new stored data. Spec: C:/Users/ecual/.claude/plans/FEATURE-teacher-share.md. Mockup (4 shapes, 390x844): C:/Users/ecual/.claude/plans/MOCKUP-teacher-share.html (read its CSS; values below are copied from it).

## What main lacks
- no teacherShare flag exists in featureFlags.ts -- grep: teacherShare
- no Tell my students button on the teacher page -- grep: Tell my students
- no per-row share icon on line-up rows -- grep: lineup-share

## Files
- src/modules/areas/shared/RoleAreaPage.tsx
- src/modules/areas/shared/LineupList.tsx
- src/lib/featureFlags.ts
- src/modules/areas/shared/teacherShare.tsx (new)
- src/modules/areas/__tests__/teacherShare.test.tsx (new)

## What to build
0. Write INVENTORY.md first (docs/briefs/teacher-share-inventory.md is NOT a file in this PR: put it in the PR body): every field, state and option of today's /account/t page (details card, FinishYourPage, LineupList rows, blocked, not-added, loading, error, empty), each with file:line. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
0b. Flag: in featureFlags.ts add `teacherShare: import.meta.env.VITE_ENABLE_TEACHER_SHARE === 'true'` with a one-line comment (OFF = page exactly as today). Add the env name wherever sibling VITE_ENABLE_TEACHER_ADMIN_CLAIM is declared (grep it; env typings/docs only if a guard requires it, stay within the 5 files).
1. teacherShare.tsx (new). Exports:
   - `eventShareUrl(slug, seriesId)`: `eventHref({ slug, event_id: seriesId })` from `@/lib/seo/eventHref`; if the result is not absolute (`^https?:`), prefix `window.location.origin`. NEVER the dashboard URL.
   - `shareMessage({ eventName, date, url })`: lines `<eventName>`, `<Fri 6 Dec>` (en-GB weekday short, day numeric, month short, from the YYYY-MM-DD key, timeZone UTC so no day shift), `<url>`, joined with `\n`. No venue (the RPC has none).
   - `shareEvent({ eventName, date, url })` (copy the pattern of src/components/venue/VenueActionRow.tsx:23-50 and src/components/ShareButton.tsx): if `navigator.share` exists: call it with `{title, text, url}`; on an error named AbortError do NOTHING (no toast); on any other error copy the url with `navigator.clipboard.writeText` and `toast.success('Link copied')` (sonner, as ShareButton) or `toast.error("Couldn't copy, try again")`. If `navigator.share` does not exist: `window.open('https://wa.me/?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer')`.
   - `nextShareable(series)`: first series (in the given order, which is soonest first) that has a slug, else null.
   - `TeacherShareCard({ series, onEdit })` where `series` = groupLineup(rows). Renders the big card (spec below).
2. LineupList.tsx: add optional prop `shareable?: boolean` (default false). When false: unchanged, byte for byte behaviour. When true: each `SeriesRow` with a slug renders as a flex wrapper: the existing `<Link>` (flex-1, keeps `data-testid="lineup-row"`, ChevronRight removed) plus a sibling `<button type="button" data-testid="lineup-share" aria-label={`Share ${eventName}`}>` 44x44 (`w-[44px] h-[44px] shrink-0 grid place-items-center`, glyph `&#8599;` at 20px, text colour ink) that calls `shareEvent` for that series' soonest row. Never nest the button inside the Link. A row with no slug has no icon and stays a plain div. The icon appears on rows revealed by "Show all N" too. Wrapper padding: `pr-[4px]` on the right, link keeps `pl-[16px] py-[10px]` (mockup `.r`).
3. RoleAreaPage.tsx, only when `flags.teacherShare && role === 'teacher'`:
   - Render `TeacherShareCard` ABOVE the details card, only when `lineup.status === 'success'` (hidden while loading and on list error; the existing list error + retry stays as is). Pass `shareable` to `LineupList`.
   - With events and a shareable next: the big button is "Tell my students" (shares `nextShareable`). The details card's "Edit details" (testid `edit-details`) becomes a quiet underlined text link (below), still navigating to `paths.profile`.
   - Zero events (or no event has a slug): the card shows 0, the existing empty line text, NO "Tell my students"; "Edit details" (testid `edit-details`) is the one big orange button INSIDE the number card, and the details card keeps its meter but no second edit button. Never a dead share button, never a link to the teacher profile page (it is a coming-soon gate).
   - Blocked, not-added, signed-out and roles-error states are untouched (no number, no button). DJ page: untouched.
   - Number = number of series in `groupLineup(rows)` (a 13-date weekly class counts 1), NOT the 10 shown. Label `event coming up` when 1, else `events coming up`. The "Next:" line = `Next: <eventName>, <Fri 6 Dec>` of the shared event.
4. Exact CSS (copied from the mockup; use arbitrary-value Tailwind `text-[72px]` etc., explicit px, the site's html font-size is ~13.5px on phones so never rem):
   - Number card: `border border-[#e5e7eb] rounded-[16px] p-[20px] bg-white`.
   - Number row: `flex items-baseline gap-[12px]`. Number: `text-[72px] font-extrabold leading-none tracking-[-2px] tabular-nums` colour #14161a. Label: `text-[17px] font-semibold` colour #6b7280.
   - "Next:" / empty line: `mt-[10px] mb-[16px] text-[15px]` colour #6b7280.
   - Big button (Tell my students AND the zero-event Edit details): `h-[52px] w-full rounded-[14px] border-0 bg-[#f0703a] text-[#1a1208] text-[17px] font-extrabold`.
   - Quiet link: `flex items-center min-h-[44px] text-[15px] text-[#6b7280] underline`.
   - Gap between the number card and the other sections: the page's existing section gap (do not add a new one).
   - Page stays on its current theme tokens elsewhere; the white look is a separate parked job, do not touch AreaFrame or ember.css.
5. Test (vitest + RTL, new file): flag-off render = no number, no `lineup-share`, `edit-details` is the existing PrimaryButton; flag-on with shapes: 1 event, a 13-date single series (number 1, "and 12 more dates"), 12 series with one slug-less row (number 12, 11 icons among shown rows, none on the slug-less row, icons also after "Show all 12"), none (0, no Tell my students, Edit details is the big button), loading (no number, no button), list error (no number, no button, retry works). Behaviour: the big button calls `navigator.share` with a url equal to the EVENT url and `not.toContain('/account')`; AbortError = no toast; other error = clipboard + "Link copied"; no `navigator.share` = `window.open` with a wa.me url containing the event url; message has name, "Fri 6 Dec" style date, url. Run the new tests against the flag-off code first where meaningful.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, src/components/ShareButton.tsx, AreaFrame.tsx, ember.css, DJ page, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. Do not flip any flag. Use HTML entities for punctuation in JSX.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
