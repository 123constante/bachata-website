# Brief: One safe link checker for typed websites; profile appearances show an error, not an empty list (P675 P678)
Brief-version: 2
Branch: claude/bugfix-links-timeline-error
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 6 files, 200 lines
Design: none (no screen change) - bug fixes only; the one new state reuses the standard error line with retry already used on DJProfile

## Goal
Two live bugs. (1) A typed website such as `Https://studio.example.com` or `httpdance.co.uk` becomes a broken link on the teacher profile, because local helpers test `startsWith('http')`. (2) A failed read of profile appearances shows "No event appearances yet." Fix both through one shared mechanism each and pin them with table tests. Owner click 2026-12-24: "Fix 1-4 incl. calendar".

## What main lacks
- extends: safeExternalHref treats the scheme case-insensitively and exactly -- grep: safeExternalHref
- Profile appearances show an error line with a retry on a failed read -- grep: timeline-read-failed

## Files
- src/lib/url.ts
- src/pages/TeacherProfile.tsx
- src/components/dj/djFormat.ts
- src/components/profile/ProfileEventTimeline.tsx
- src/lib/__tests__/safeExternalHref.table.test.ts (new)
- src/components/profile/__tests__/ProfileEventTimeline.error.test.tsx (new)

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for:
(a) every `startsWith('http')` in `src` outside tests (expected: `lib/url.ts` 10, `pages/TeacherProfile.tsx` 137, 150, 157, `components/dj/djFormat.ts` 28, `lib/utils.ts` 202 and 228, `modules/organiser/shared/linkRules.ts` 51, `lib/breadcrumbs/jsonLd.ts` 67) and, for each, whether the value is typed by a person and where the result is rendered;
(b) every caller of the three local helpers in `TeacherProfile.tsx` (about lines 131-160) and of the `djFormat.ts` helper;
(c) every user of `ProfileEventTimeline` (expected: `DancerProfileGrid.tsx` about 472, `TeacherProfile.tsx` about 723) and what `useProfileProgramAppearances` returns on an RPC error;
(d) the error-with-retry pattern in `src/pages/DJProfile.tsx` about line 218.
Coverage: every row of the inventory is either fixed by this PR or listed under "Not changed" with a reason (the sites outside Files go in "Not changed" as follow-ups; do not edit them).

## What to build
1. `src/lib/url.ts` `safeExternalHref`: decide "already has a scheme" with a case-insensitive test for `http://` or `https://` at the start (for example `/^https?:\/\//i`), not `startsWith('http')`. Otherwise prepend `https://`. Still parse with `new URL` and still return only `http:` or `https:` results, else `undefined`. Signature unchanged.
2. `src/pages/TeacherProfile.tsx`: the website link and the other typed-link helpers (about lines 131-160) get their final href from `safeExternalHref`. A value that does not yield a safe href renders no link (same as an empty value today). Keep the `@handle` display logic; only the scheme test changes there (use the same shared test, exported from `url.ts` if needed). No markup, class or copy change.
3. `src/components/dj/djFormat.ts` line 28: same, through `safeExternalHref`. If its return type today is `string` and callers need a string, keep the type and return `''` for an unsafe value only if the callers already treat `''` as "no link"; say which in the PR body.
4. `src/components/profile/ProfileEventTimeline.tsx`: also read `isError` and `refetch` from `useProfileProgramAppearances`. When `isError`, render the same error line with a retry button as `DJProfile.tsx` (same classes and wording style; root element carries `data-testid="timeline-read-failed"`), never `emptyText`. Retry button: explicit px height of at least 44px. Loading and filled states unchanged.
5. Tests. Run each new test against the unfixed code first and paste the failing output in the PR body.
   - `safeExternalHref.table.test.ts`: `Https://a.com`, `HTTP://a.com`, `http://a.com`, `a.com`, `httpdance.co.uk`, `  a.com/x  `, `javascript:alert(1)`, `JavaScript:alert(1)`, `data:text/html,x`, `//a.com`, `mailto:a@b.c`, empty, spaces, null. Expected: a valid https/http href or `undefined`; nothing but http/https ever returned.
   - `ProfileEventTimeline.error.test.tsx`: RPC error shows the error line and no empty text; retry calls refetch; empty success shows the empty text; loading shows skeletons.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, src/lib/utils.ts, src/modules/organiser/**, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.
Never run `gh api`. Read this brief with `git fetch origin brief/bugfix-links-timeline-error && git show FETCH_HEAD:docs/briefs/bugfix-links-timeline-error.md`.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the teacher, DJ and dancer public profiles show the same links and the same appearances states as signed in.
- No signal: a failed appearances read shows the error line with Retry, never the empty text; links need no network to render.
- Reload or Back: the appearances read runs again; an error state clears once a read succeeds.
- Second save: n/a because nothing here saves.
- Account type: the same for teacher, DJ, dancer and vendor profiles that use the timeline; each is in the test table.
- Off or not loaded: while loading, the existing skeletons show; a profile with no website shows no link, as today.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Shapes to survey read-only (counts only, no values): typed website values by shape - starts `http://`, starts `https://`, any other capitalisation of the scheme, no scheme, starts with the letters http but no `://`, empty or null - for teacher and DJ profiles.
