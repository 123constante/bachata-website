# Brief: fix(web): review block on PR 3625 - link rule, "On now", red tests, missed link readers
Brief-version: 2
Branch: claude/public-pages-five-bugs
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same PR (3625): push to the existing branch, open no new PR.
Size: 12 files, about 150 lines
Design: none (bug fix, one owner-picked word "On now")

## Goal
PR 3625 is green, running festivals read "On now", and typed links with any capitals open correctly.

## What main lacks
- extends: src/lib/url.ts safeExternalHref in PR 3625 turns "httpx://example.com" into a valid https link and reds linkRules.renders.matrix.test.ts. Rule: a value matching /^[a-z][a-z0-9+.-]*:\/\//i is parsed as it is, else https:// is put in front; return only http or https. Same rule in the copy src/modules/organiser/shared/linkRules.ts:51 (keep it a copy, no import) and in src/components/dj/djFormat.ts, which must also refuse other schemes such as javascript: -- grep: safeExternalHref
- extends: tests/regression/today/authCallback.today.test.tsx:98 expects the stored return target to be kept; clearing it is wanted, so set pendingKept false and rename the row -- grep: pendingKept
- extends: src/lib/festivalCountdown.ts:16 returns "Today" when days <= 0; days < 0 must return "On now" (days 0 stays "Today"), with a day-2 grid card test -- grep: festivalCountdown
- extends: case-sensitive startsWith('http') link readers at src/modules/profile/dancerPublicProfile.ts:176,183,194, src/modules/vendor/utils.ts:55 and src/modules/dancer-app/public-page/model.ts:151 turn "Https://x" into a broken link; use the same rule, with tests for capitals -- grep: startsWith

## Files
- the files named above and their tests

## What to build
1. Failing tests first, then the smallest fix.
2. Fill the PR body (it still says TO FILL): per bug the test name, "## Verified on real data", "## Phone QA". Say plainly that the old FestivalHub countdown and the old TeacherProfile page are switched off in prod, so those two edits change nothing visitors see.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/lib/monthStep.ts, supabase/**, migrations, workflows, scripts/**, .env*, any file not needed here.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: links and festival cards same for signed-out visitors
- No signal: n/a because unchanged by this round
- Reload or Back: n/a because unchanged by this round
- Second save: n/a because nothing is saved
- Account type: n/a because same for all accounts
- Off or not loaded: festival with no end date stays one day, never "On now"

## Done when
One push; tests green including the full unit job; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
