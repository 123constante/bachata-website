# Brief: fix(web): five public-page bugs - festivals vanish, countdown, profile read failure, teacher link, sign-in return (P672, P674, P675, P678, P679)
Brief-version: 2
Branch: claude/public-pages-five-bugs
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 9 files, about 250 lines
Design: none (bug fixes, no new screen; a failed read uses the app's existing error state)

## Goal
Visitors see running festivals, a right countdown, working teacher links, an honest error when a read fails, and sign-in lands where they meant.

## What main lacks
Read in code at origin/main 3c8d06197. Reproduce each with a test that FAILS on main first. If one is not real, change nothing for it and say why in the PR.
- extends: src/lib/festivalsList.ts:110 filterUpcomingFestivals compares start date only; a multi-day festival must stay listed (/festivals, home rail, search) through its end date, London dates -- grep: filterUpcomingFestivals
- extends: src/lib/festivalCountdown.ts:7 and src/pages/FestivalHub.tsx:210 parse a London date-only string as UTC midnight, so "Now!" shows from 01:00 BST; use London calendar days -- grep: festivalCountdown
- extends: src/components/profile/ProfileEventTimeline.tsx ~57 never reads isError, so a failed read shows "No event appearances yet"; show the standard error with retry -- grep: isError
- extends: src/pages/TeacherProfile.tsx:137-148 case-sensitive startsWith('http') breaks "Https://..." and "httpdance.co.uk"; use safeExternalHref from src/lib/url.ts -- grep: safeExternalHref
- extends: src/pages/AuthCallback.tsx:437-456 keeps auth_pending_return_to when a URL returnTo was used, so a later plain sign-in lands on the old event; clear it on every completed sign-in -- grep: auth_pending_return_to

## Files
- the files named above and their test files

## What to build
1. Failing test per bug, then the smallest fix.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not needed by the five bugs.
PR 3624 (branch claude/cache-rarely-changing) changes sign-in caching and is open: do not edit its files beyond the lines these bugs need.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: festivals and teacher pages unchanged for signed-out visitors
- No signal: profile appearances shows error with retry, not the empty state
- Reload or Back: a reload of the auth callback still reaches the intended page
- Second save: n/a because nothing is saved
- Account type: n/a because same for all accounts
- Off or not loaded: festival with no end date behaves as a one-day festival

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), per bug the test name or why not real; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
