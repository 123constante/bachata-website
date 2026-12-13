# Brief: ev-b3 D2 fix round 1 (PR 3162)
Brief-version: 1
Branch: claude/ev-b3-d2
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same PR, no new one.
Size: 3 files, 120 lines
Design: none (no new layout; the existing note and Undo show in more of the right cases)

## First: INVENTORY.md
Before changing code write INVENTORY.md in your handover notes (do not commit it): every per-date override key (facts, gallery, title, sessions) from the admin app, the current Website and the public page, with file:line, which Undo resets and which it cannot, GAPs listed. End with a coverage count.

## What main lacks
- No date-page note for a changed date -- grep: NightChanged

## Files
- src/modules/organiser/p3/v2/NightChanged.tsx
- src/modules/organiser/p3/v2/__tests__/nightChanged.test.tsx
- src/modules/organiser/p3/v2/NightBody.tsx (only if needed)

## What to fix (review: docs/review/3162-r1.md)
1. `knip` is red: drop `export` from NC, factsUndoStep, peopleDiffer, weekdayOf (test through the component, or keep only what knip accepts).
2. The list says "Changed" (server has_own_changes: ANY override key except cancellation_reason_label) but the date page only checks six keys. Make the page's test cover every key that the Undo resets (all resetNormalPlan keys, incl. gallery), and make Undo reset them with the existing save. A key Undo cannot reset with an existing command: do not invent one; still show the note, without claiming it was put back, and name it in the commit body.
3. Level keys equal to the series are a server bug, fixed separately. Do nothing for it.
4. Tests: a date that owns only a gallery shows the note and Undo, and Undo clears it; an untouched date still sends nothing.

## Do NOT touch
Any other file. workflows, .env*.

## Done when
One push; `npx knip` shows no new unused exports; tsc 0 errors in touched files; last commit subject ends with the [worker-done ...] marker.
