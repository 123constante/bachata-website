# BRIEF: Years dancing ladder W2b (review fixes on PR #3320)

Brief-version: 1
Size: 4 files, 60 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7; no visual change in this brief).
Repo: 123constante/bachata-website. Continue ON branch claude/years-dancing-w2 (PR #3320 exists). Push to that branch, no new PR. Stop after the push and report. Never merge or approve. Behind flags.yearsLadder only; OFF = today byte-for-byte.

FIRST update docs/handover/years-dancing-w2-INVENTORY.md: every field, state and option the fixes below touch (admin app, current Website, public page), file:line cited, GAPs listed against the spec, ending with a coverage count. Then build.

Independent review of head 0d9e8b93 found these. Fix all, add a test for each.
1. EditScreen.tsx ~line 345: the `?focus=year` focus query returns the first button in page order, so focus lands on row 0. Query `[role=radio][tabindex="0"]` first, fall back to the old selector. Test: `?focus=year` with a stored year focuses the selected row.
2. YearsLadder.tsx ~28-32: on load it always calls scrollIntoView({block:'center'}), so Edit opens part-way down for everyone. Scroll only when the page opened with `?focus=year` (or onboarding passes a new prop `scrollToSelected`); default no scroll. Test both.
3. Duplicate id `dance_started_year` on the wrapper (EditScreen ~462) and the ladder default id. Keep one (the ladder's), drop the wrapper id, make sure any label or focus lookup still works.
4. Clamp to server year (S12): if the screen has a server year, use it as `now`; otherwise keep the browser year and say so in the handover.
5. Add the missing tests: unsaved pick survives Back; January rollover (store year Y, re-render with now=Y+1, row "1 year ago" is selected).

## Files
- src/modules/dancer-app/screens/edit/YearsLadder.tsx
- src/modules/dancer-app/screens/edit/EditScreen.tsx
- src/modules/dancer-app/screens/edit/__tests__/YearsLadder.test.tsx
- src/modules/dancer-app/screens/edit/__tests__/EditScreenYears.test.tsx

## What main lacks
- extends: the review findings above on the W2 branch; nothing else changes. -- src/modules/dancer-app/screens/edit/EditScreen.tsx
