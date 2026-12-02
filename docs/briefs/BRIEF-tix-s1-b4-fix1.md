# BRIEF: tix s1 B4a fix round 1 (review 2762-r1)

Brief-version: 2
Size: 3 files, 120 lines
Mockup: screen 2 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG (no look change; text and tests only).
Repo: bachata-website. Branch: claude/tix-s1-b4 (SAME branch, same PR #2762, switch ticketEditorV3 stays OFF). Read docs/review/2762-r1.md on branch claude/tix-s1-b4 (or brief/tix-s1-b4-fix1) first.

## What to build
1. BLOCKER CI: TicketEditor.tsx:46 dayMonth uses month:'short' (G1 guard consistency.matrix.test.tsx:198-202). Delete dayMonth; export dayOf from p3/tickets3/ticketListModel.ts:20 (London, full month) and use it in saleDatesLine. Update the four expectations to full months: "31 December to 5 February", "Opens 31 December", "Closes 5 February", "Sales closed 30 November".
2. BLOCKER DST test: replace the weak test. Type London times and assert the instant sent: 2026-03-29T03:00 -> 02:00Z; 2026-10-25T00:30 -> 2026-10-24T23:30Z; 2026-10-25T02:30 -> 02:30Z. Pin 2026-03-29T01:30 (missing hour): assert whatever londonInputToIso returns, or a "Pick a date and time" refusal if it returns null. Add a convert-and-back test on the repeated 2026-10-25 01:30. New tests must fail without the change.
3. Nit: past-close check: simplify `(isNew || closeChanged) && ... && isNew` to isNew.
4. Nit: sameInstantOrNull exists in two files: export once and import.
5. Nit: detect the server refusal by reason code 'invalid_sales_window', not message text, if the reason is available on the result.
6. Nit: manager test: tap Save and assert stored dates are passed through unchanged.

## What main lacks
- full-month sale-date line and real DST tests -- grep: dayOf

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx
- src/modules/organiser/p3/tickets3/ticketListModel.ts (export dayOf only)
- src/modules/organiser/p3/tickets3/__tests__/ticketEditor.test.tsx

## Rules
Do not change anything else. Run tickets3 tests and src/modules/organiser/__tests__/consistency.matrix.test.tsx locally; both must pass. Files over 2 KB via scripts/safe-edit.py. Push early. Do not merge. End the final commit subject with the worker-done marker.
