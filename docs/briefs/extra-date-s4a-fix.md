# Brief: extra date S4a FIX (flag organiserExtraDate, off)
Brief-version: 1
Branch: claude/extra-date-s4a-list (PR #3178 is open; push to the SAME branch, head cd83d90d1. Do not open a second PR.)
Lane: careful, Sonnet. Repo 123constante/bachata-website.
Size: 4 files, 50 lines
Design: docs/design/extra-date frames 28, 29, 05 (frozen).

Never run `gh api`. Review to read first: docs/review/3178-r1.md on branch claude/review-3178-r1 (nits 1 and 2).

## What main lacks
- extends: `src/modules/organiser/p3/v2/DatesSheet.tsx` (PR branch) -- grep: data-testid="dates-more"
- extends: `src/modules/organiser/p3/v2/datesSheet.css` (PR branch) -- grep: .x-pill

## Files
- src/modules/organiser/p3/v2/DatesSheet.tsx
- src/modules/organiser/p3/v2/datesSheet.css
- src/modules/organiser/p3/v2/__tests__/datesSheetExtra.test.tsx
- docs/briefs/extra-date-s4a-fix.handover.md

## Fix
1. The button reads `Show N more dates`, where N is every coming date not yet shown (frame 28: 52 coming, 20 shown, "Show 32 more dates"; frame 29: "Show 33 more dates"). One left: `Show 1 more date`. It still adds 20 per tap. Tests assert the text for 21, 45 and after one tap on 45.
2. Spacing as drawn: `.x-pill` and `.ds-tag` have margin 0; the gap is a normal text space before the pill and before the tag (add it in the JSX where it is missing, including any other place on the branch that renders the pill after text: EditorV2/EventShell already gated by the flag; change them only if the pill has no space there, and then list the file in the handover).

## Done
datesSheetExtra tests pass, tsc (tsconfig.app.json) has 0 errors in branch files, pushed to claude/extra-date-s4a-list, handover written.
