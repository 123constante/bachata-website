# Brief: ev-b3 A1 fix round 2 (PR 3161)
Brief-version: 1
Branch: claude/ev-b3-a1
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same PR.
Size: 2 files, 10 lines
Design: none

## First: INVENTORY.md
Before changing code write INVENTORY.md in your handover notes (do not commit it): every user-facing string in the sheet with file:line, raw punctuation GAPs listed. End with a coverage count.

## What main lacks
- No AI help in the description sheet -- grep: event-describe

## Files
- src/modules/organiser/p3/v2/AboutSheet.tsx
- src/modules/organiser/p3/v2/__tests__/aboutMatch.test.tsx (only if a test compares the old characters)

## Fix
unit-shard 1/4 is red: consistency.matrix.test.tsx:267 refuses raw punctuation. Replace the two raw ellipsis characters with … and the two raw right single quotes with ’ (in string literals; use HTML entities in JSX text). Nothing else.

## Done when
`npx vitest run` on consistency.matrix and aboutMatch passes; npm run check:mojibake passes; one push; commit subject ends with the [worker-done ...] marker.
