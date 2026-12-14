# Handover: extra date S4a fix (flag organiserExtraDate, off)

Done on branch claude/extra-date-s4a-list (PR #3178).

- DatesSheet.tsx: button reads `Show N more dates` (N = coming dates not yet shown), `Show 1 more date` for one. Still +20 per tap.
- Spacing: `.x-pill` and `.ds-tag` margin 0 in datesSheet.css; a normal text space added in the JSX before the pill and tag.
- EditorV2.tsx and EventShell.tsx: the pill had no space before it, so a gated space was added (inside the flag condition, flag off unchanged).
- Tests (datesSheetExtra): text for 21, 45, 52 and after one tap on 45; space before the pill.

Checks: vitest p3/v2 98 files, 1290 tests pass; tsc 0 errors in touched files.
Not verified: no browser walk at 390x844. Review nits 3 to 5 are left alone.
