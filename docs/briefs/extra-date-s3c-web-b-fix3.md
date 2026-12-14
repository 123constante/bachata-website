# Brief: extra date S3c web-b FIX 3 (flag organiserExtraDate, off)
Brief-version: 1
Branch: claude/extra-date-s3c-web-b (PR #3168 is open; push to the SAME branch, head 6093c6d3c. Do not open a second PR.)
Lane: careful, Sonnet. Repo 123constante/bachata-website.
Size: 4 files, 60 lines
Design: none. Nothing on screen changes look.

Never run `gh api`. Read files with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.
Review to read first: docs/review/3168-r2.md on branch claude/review-3168-r2 (finding R2-B1 and nit N2).

## What main lacks
- extends: `src/modules/organiser/p3/v2/AddDateForm.tsx` baseRow (PR branch) -- grep: original: { series_item_id
- extends: `src/modules/organiser/shared/addDate.ts` addDateProblem (PR branch) -- grep: export function addDateProblem

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx
- src/modules/organiser/shared/addDate.ts
- src/modules/organiser/p3/v2/__tests__/addDatePriceTimes.test.tsx
- docs/briefs/extra-date-s3c-web-b.handover.md

## Fix
1. R2-B1. A series session with no time is stored as NULL. baseRow builds `original` with '' for it, and buildPayload echoes it, so the server refuses the whole add once ANY session is edited. Build `original.start_time` and `original.end_time` as `start || null` / `end || null`. The draft row's `start`/`end` stay as they are. Test (write first, see it fail on 6093c6d3c): class + party + a session with no time; move the party start; the untimed session is sent with start_time null and end_time null. Also the case of a session with only one of the two times stored: it must be sent exactly as stored (null for the missing one); if the server would refuse that pair, report it in the handover, do not invent a time.
2. N2. A server refusal from the programme command (`invalid_payload: session ...`, `programme_incomplete`, `permission_denied: programme ...`) must not offer a retry that cannot work: action 'add', line "Not added. These session changes can\u2019t be saved. Tap Back to the usual times, then Add. Your changes are kept." Test each of the three.

## Done
All addDate tests pass, tsc (tsconfig.app.json) has 0 errors in branch files, pushed to claude/extra-date-s3c-web-b, handover lines appended.
