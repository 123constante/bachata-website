# Brief: Unsaved drafts belong to one account
Brief-version: 2
Branch: claude/p972-web-drafts
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 6 files, 60 lines
Design: no screen: none (db/docs/ci)

Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`. Never run `gh api`.
The repo is public: keep the branch, commit messages and PR text short and neutral ("tidy", "hardening"), with no description of how anything could be misused.
No visible screen change: no drawing, nothing to inventory.

## Goal
Unsaved drafts on a device are only ever shown to, or saved by, the account that typed them.

## What main lacks
- extends: unsaved drafts are not tied to one account -- grep: tixdraft

## Files
- src/hooks/useAuth.tsx
- src/lib/personScopedStorage.ts
- src/lib/pendingLevelRating.ts
- src/modules/organiser/p3/v2/useTicketDraft.ts
- src/modules/teacher-way-in/journeyDoor.ts
- src/modules/teacher-way-in/TeachQuestionsPage.tsx

## What to build
1. useAuth.tsx (about lines 150-200): when a session expires the known user id is lost and clearPreviousPersonStorage(false) keeps the DRAFT_PREFIXES keys. A different account signing in next must not get them; the SAME account signing back in keeps them (typed input is never lost).
2. pendingLevelRating.ts: store the user id with the kept vote; send it only for that user. A vote kept while signed out still goes to whoever signs in next from that same flow.
3. useTicketDraft.ts: the `tixdraft:` key must be per account, or registered in personScopedStorage.ts.
4. journeyDoor.ts and TeachQuestionsPage.tsx: a teacher draft is never written back after sign-out, and a draft with another uid (or, once someone is signed in, no owner that can be proven) is not reused by a different account. startFromTeach must respect kept.uid. Keep the signed-out then sign-up flow working: the person who typed while signed out still sees their answers after signing in.
Each point gets a test that fails on the unfixed code.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (test files for listed files are allowed).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: drafts typed signed out still reach the account that then signs up
- No signal: nothing new saves; drafts stay on the device
- Reload or Back: same account keeps its drafts
- Second save: unchanged
- Account type: a different account never sees them
- Off or not loaded: unchanged when the teacher switches are off

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
