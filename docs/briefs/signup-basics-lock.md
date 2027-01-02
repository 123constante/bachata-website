# Brief: Sign-up stage 2, job C: the lock and the ask at every sign-in
Brief-version: 2
Branch: claude/signup-basics-lock
Lane: careful, Opus. Repo 123constante/bachata-website. Branch from claude/signup-basics-draw; push your branch, open NO PR.
Size: 12 files, 600 lines
Design: approved drawing prototype/signup-basics/ on the base branch (owner "Build this" 2027-01-02).

## Rules for this worker
- Never run `gh api` (it hangs on a permission prompt). Read with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.
- Another worker is fixing tests for the sign-up screens on claude/signup-basics-draw at the same time. Touch only the files below.
- The repo's pre-push checks did not run in the last container. Run them by hand.

## Goal
New accounts must finish their profile before the dancer area opens; existing members with gaps are asked at every sign-in and can tap "Not now".

## What main lacks
- nothing reads the server's `must_finish` answer -- grep: must_finish

## Files
- src/components/account/DancerProfileGate.tsx
- src/modules/dancer-app/shell/DancerAppShell.tsx
- src/lib/resumeOnSignIn.ts
- src/pages/AuthCallback.tsx
- the one module that reads the profile missing/finish answer from the server (add `must_finish` there)
- tests for the above

## What to build
Server side is admin PR #3978 (branch claude/signup-basics-sql, applied before this ships): the my-profile finish read and save answers gain `must_finish: boolean`, a key of the same JSON that carries the missing list. Read that migration for the exact shape if you can reach the admin repo.
1. Lock: when `must_finish` is true, DancerProfileGate and the DancerAppShell dancer tabs (`posterHold`) treat the profile as unfinished, and send the person to the first missing question. Today's four-basics lock stays as it is.
2. Never lock on doubt: key absent (old server), read failed, read slow, no profile row = `must_finish` false. An existing member must never be locked by this change. This is the most important test.
3. Exempt from the new lock: /app/welcome (and /finish-profile), the Tickets screen and ticket pages (a buyer sees the QR before any question), settings, sign out. No redirect loop: prove the question screens are reachable while locked.
4. Last answer saved = unlocked at once, without reload.
5. A new account that taps "Not now" on a later sign-in leaves the questions, but the lock still holds.
6. Ask at every sign-in: an existing member with gaps (missing one of the four basics, or four done with anything left, country excluded) is sent to the missing questions at EVERY new sign-in, with "Not now" going where they were heading. Check resumeOnSignIn.ts and AuthCallback.tsx for anything that makes a "Not now" or an earlier ask stop the next sign-in from asking, and remove it for this ask. People who stay signed in are not asked. The skips already there (claim, invite, ticket, organiser pages and the rest of resumeSkips/askSkips) stay. Both flags resumeOnSignIn and dancerSignupPoster are ON in production.
7. Do NOT add completeness to `_dancer_area_allowed_v1` or change `profile_complete_v1` use, and add no new switch.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, and the sign-up screen files.

## What can go wrong (test each)
Existing member locked; buyer blocked from the QR; redirect loop between gate and questions; teacher with an unfinished journey locked out of the screens that finish it; claim or invite link hijacked by the ask; stale cached `must_finish` true after the last save; another person's cached answer after sign-out and sign-in.

## Six situations (build and test each; the reviewer ticks each)
- Signed out: no lock, no ask; sign-in then returns to where they were going.
- No signal: no lock from a failed read; question screens keep typed input, "Try again".
- Reload or Back: locked person lands on the first missing question again; no loop with Back.
- Second save: double tap or two tabs writes once, no error.
- Account type: dancer, teacher, DJ, organiser; linked second sign-in is never locked (server answers false).
- Off or not loaded: old server without `must_finish` behaves as today.

## Done when
Tests green for the files you touched, tsc clean, a per-CI-job table and "Verified / NOT verified" lines in docs/handover/session-handover-2027-01-02-signup-lock.md; last commit subject ends with the [worker-done ...] marker.
