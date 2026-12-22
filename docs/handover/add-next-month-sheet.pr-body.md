# Add next month: the organiser's sheet on All dates (website slice B)

A course's All dates now ends with **Add next month**: one sheet, one owner_add_next_block_v1 call, one key per form. No flag (undo = revert this PR). Handover: `docs/handover/add-next-month-sheet.md`.

## Inventory
| Place | What it does | Covered |
|---|---|---|
| AllDatesScreen.tsx foot | Add a date / why; now Add next month for a course | yes |
| DateSheet.tsx AddDateSheet, useGo | pattern reused (KeyRing, useSendPlan, Sheet) | yes |
| data/dates.ts PLAN.add + sendPlan | PLAN.addBlock + block runner | yes |
| model/dates.ts addDateWhy / DATE_WHY | closed + cap words reused | yes |
| KeyRing / useSendPlan | one key per plan, refetch after | yes |
| commandErrorMessage | fallback for unmapped refusals (monthFailure) | yes |
| dates.send.test.tsx, eventPage.matrix, walk-p3-walklist (footer asserts) | weekly paths unchanged, still green | yes |
| types.ts regenerate | gen:types refused (token) | GAP |

coverage: covered 7 of 8, GAP 1

## Verified on real data
- Shapes surveyed: prod read-only: 20 courses (10 live, 8 ended, 2 archived, 0 paused, 0 draft); course_total_sessions 8 to 16, none null; 139 course dates, all block_no null (block 1); owner_add_next_block_v1 signature and its refusal texts.
- Checks run: vitest all of src/modules/organiser/p3 (13161 passed); new addMonth model matrix (42) and screen matrix (18); tsc -p tsconfig.app.json 0 errors in branch files; check:mojibake clean; /code-review low no findings.
- NOT verified: types.ts not regenerated (token refused); no real add sent to prod; Vercel preview URL not read (API blocked here).

## Phone QA
- Sizes checked: 390x844 not walked by the worker; the lead walks it on a phone.
- Walked: none by the worker (no browser session against prod data).
- Not verified: the whole sheet on a phone, the sign-in round trip on a real device, the preview URL.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCJdEhPcyrX9RwPuuK
