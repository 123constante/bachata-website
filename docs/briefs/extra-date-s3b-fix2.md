# Brief: extra date S3b fix2: add form must not reopen by itself (flag organiserExtraDate, off)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (#3163).
Size: 3 files, 80 lines
Design: docs/design/extra-date/ on branch brief/extra-date-s3b (no visual change).

## Goal
The add form reopens only after its own sign-in trip. Review r4 at bb06064e7.

## What main lacks
- a sign-in-only reopen key -- grep: addDateReopen

## Step 0: inventory first
Before changing code, write INVENTORY.md in your scratch area (not committed): every way the add form opens and closes, file:line cited, GAPs listed. End your final message with a coverage count.

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx (new)
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/__tests__/addDateForm.test.tsx (new)

## What to build
1. EditorV2.tsx:55 reopens the form whenever addDate:<seriesId> is in sessionStorage, so it pops up unasked after "Open that date", bring-back, or leaving the page. Store a separate addDateReopen:<seriesId> key only inside signIn(); reopen only on that key, remove it once used, and only when the add button is shown and not greyed. Clear the stored date on "Open that date" and on a successful bring-back.
2. After a version conflict the disabled wait is capped at 10 seconds.
3. Venue tile: show the dots only while venues.isLoading; a failed load shows "Venue not set" (or the series venue name).
4. Tests: no reopen after Open-that-date; no reopen when the button is greyed; reopen after sign-in; failed venue load.

## Do NOT touch
Calendar files, src/components/ui/dialog.tsx, consistency.matrix.test.tsx, supabase/**, workflows, scripts/**, .env*.

## Done when
vitest on src/modules/organiser green; check:knip and check:mojibake pass; tsc 0 errors in touched files; no handover file; last commit subject ends with the [worker-done ...] marker. Do not edit the PR title or body.
