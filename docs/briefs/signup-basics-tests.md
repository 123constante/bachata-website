# Brief: Sign-up stage 2, job B2: make the screens' tests green and add the missing ones
Brief-version: 2
Branch: claude/signup-basics-draw
Fix-of: #4039
Lane: careful, Opus. Repo 123constante/bachata-website. One PR (#4039).
Size: 15 files, 900 lines
Design: approved drawing prototype/signup-basics/ on this branch (owner "Build this" 2027-01-02).

## Rules for this worker
- Never run `gh api` (it hangs on a permission prompt). Read with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.
- Read first: docs/handover/session-handover-2027-01-02-signup-basics.md (on this branch) and docs/briefs/signup-basics-web.md (branch brief/signup-basics-web). That brief still applies.
- The repo's pre-push checks did not run in the last container. Run them by hand.
- Another worker is building the lock on claude/signup-basics-lock. Do NOT touch DancerProfileGate, DancerAppShell, resumeOnSignIn, AuthCallback or profileFinishApi.

## Goal
Finish the screens job: red tests fixed, new tests written, PR body written.

## What main lacks
- no test covers Not now for members -- grep: onNotNow

## Files
- the test files the handover lists as red, and new tests beside the screens
- the screen files named in docs/briefs/signup-basics-web.md (only to fix a real bug a test finds)

## What to do
- Check each red test: change it only when it pins behaviour the brief or drawing replaced. A failure that shows a real bug gets a code fix.
- Write the new tests the handover lists. They must fail on the unfixed code.
- Country as its own constant (not in EXTRAS) is accepted.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*.

## Six situations (the reviewer ticks each)
- Signed out: sign in, return to the same question.
- No signal: question stays, typed input kept, "Try again".
- Reload or Back: first missing question; saved answers never re-asked.
- Second save: double tap writes once.
- Account type: WhatsApp only for teacher, DJ, organiser.
- Off or not loaded: old server list with nationality still works.

## Done when
PR #4039 title starts "feat(sign-up):", body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:), "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) and a per-CI-job table; tests green; if you cannot edit the PR body, put it in docs/handover/ and say so; last commit subject ends with the [worker-done ...] marker.
