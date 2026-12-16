# BRIEF: Years dancing ladder W2 (the list component + Me tab Edit screen)

Brief-version: 1
Size: 4 files, 380 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7). Spec: docs/briefs/years-dancing/spec/ladder.md (exact px, colours, text) + spec/ladder-mockup.md (the CSS, incl. the .row.on::before tick). Build from the spec numbers, never from a description. Behaviour + decisions S1-S12: docs/briefs/years-dancing/FEATURE.md (read it all first).
Repo: 123constante/bachata-website. Base: origin/main. One PR. Stop after the push and report. Never merge or approve. Everything behind flags.yearsLadder (env VITE_ENABLE_YEARS_LADDER, OFF = today byte-for-byte). Expiry: release + 14 days (saves). No change to partner years. Use HTML entities in JSX, not raw Unicode punctuation. Source files over 2 KB: scripts/safe-edit.py / safe-write.py.
Needs W1 merged (src/lib/yearsDancing.ts and flags.yearsLadder exist on main).

FIRST write docs/handover/years-dancing-w2-INVENTORY.md: every field, state and option of the current Website screens and public page this slice touches (and the admin app readers of dance_started_year), file:line cited, GAPs listed against the mockup spec, ending with a coverage count. Then build.

BUILD:
1. NEW src/modules/dancer-app/screens/edit/YearsLadder.tsx (+ a small co-located style block or CSS file if the repo pattern says so): props { value: number | null (stored start year), onChange(year: number), now?: number, error?: string | null, disabled?: boolean }. Renders EXACTLY spec/ladder.md: label "How long have you been dancing?" 15px/700, hint "Right side is the year you started." 13px/500, list box, 77 rows (ladderRows), row 48px min-height, 2.5px ink border, selected row dark with the tick, right side the year, then the "Your profile shows: <b>{yearsDancingText}</b>" strip ("nothing yet" when null). S10: tapping the selected row does NOT clear. S11: the list scrolls with the page (no inner scroll box). S12: role=radiogroup, rows role=radio aria-checked, roving tabindex, arrow keys move+select, one Tab stop. On mount scroll the selected row into view (block center) when value is valid; a stored value outside 1950..now selects nothing and is kept. Tap targets in px (html font is ~13.5px on phones, no rem). Tests: every state (null, 0, 1, 12, 76, old 4 and 8, junk 1949/2027, error shown, double tap fires once per distinct pick, arrow keys, no clear on re-tap).
2. src/modules/dancer-app/screens/edit/EditScreen.tsx (~line 353 and 459): flag ON renders <YearsLadder> in place of the "Dancing since" ChipChoice; draft.dance_started_year = startYearForRow(n). Saving an untouched record sends no change (S4, same as today). Server reject (invalid year) shows the message under the list and keeps the pick. January rollover while editing: keep the picked YEAR, not N. Flag OFF = unchanged. Keep the existing field id 'dance_started_year' and FOCUS_IDS working.
3. Tests for the Edit screen, flag off and on (pick, save payload is exactly now-N, reopen lands on the row, back with unsaved pick, save fails and pick kept).
Handover docs/handover/years-dancing-w2.md: Verified / Not verified, and a 390x844 screenshot of the list open (flag on) next to the spec.

## Files
- src/modules/dancer-app/screens/edit/YearsLadder.tsx
- src/modules/dancer-app/screens/edit/EditScreen.tsx
- src/modules/dancer-app/screens/edit/__tests__/YearsLadder.test.tsx
- src/modules/dancer-app/screens/edit/__tests__/EditScreenYears.test.tsx

## What main lacks
- extends: Me tab Edit offers four chip bands (Just started .. 6 years or more) storing now-0/1/4/8; no ladder. -- src/modules/dancer-app/screens/edit/EditScreen.tsx
