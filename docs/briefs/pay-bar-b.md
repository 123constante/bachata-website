# Brief: Event page how-to-pay bar (job B: remove the course sign-up card)
Brief-version: 2
Branch: claude/pay-bar
Fix-of: #3555
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch and same PR as job A.
Size: 7 files, about 150 lines removed
Design: https://claude.ai/artifact/BgqDfwfpNT9cjyMYKM6trZ (approved and frozen: the event page has no course sign-up card; the bottom bar says "Book with the organiser first.")

## Goal
The old course sign-up card on /event/:id is gone. Job A's bar already says what it said.

## What main lacks
- extends: the event page still carries the course sign-up card and its switch -- grep: courseSignupRule

## Files
- src/modules/event-page/bento/blocks/SignupRuleBlock.tsx (delete)
- src/modules/event-page/bento/blocks/__tests__/SignupRuleBlock.test.tsx (delete)
- src/modules/event-page/bento/BentoGrid.tsx
- src/modules/event-page/bento/BentoPage.tsx
- src/lib/featureFlags.ts
- scripts/flag-expiry.json
- docs/handover/2026-12-22-pay-bar.md

## What to build
1. Delete SignupRuleBlock.tsx and its test.
2. BentoGrid.tsx: remove the 'signup-rule' tile id, its two class entries, its layout row and the comment that describes it.
3. BentoPage.tsx: remove the import, the hidden-tile rule for 'signup-rule' and its switch case. Change nothing else.
4. featureFlags.ts: remove courseSignupRule and its comment.
5. scripts/flag-expiry.json: remove "courseSignupRule" from the list. No other change in scripts/.
6. KEEP the snapshot field event.signupRule (types.ts, useEventPageQuery.ts): payBarWords reads it.
7. Handover doc: update the PR body section so it describes the whole PR (job A and job B), including that the card is removed. Keep the headings "## Verified on real data" and "## Phone QA".

## Do NOT touch
Any file not listed under Files. supabase/**, workflows, .env*, src/components/ui/dialog.tsx, the calendar files.

## Done when
One push; no "courseSignupRule", "signup-rule" or "SignupRuleBlock" left outside docs/ and prototype/; tsc (tsconfig.app.json) has no new errors; unit tests, the flag-expiry check and every CI job step that applies are run and listed; last commit subject ends with the [worker-done ...] marker. Do not run gh api. You do not need to open or edit the PR.
