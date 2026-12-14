# Brief: ev-d r2 A, app CSS for four screens
Brief-version: 1
Branch: claude/ev-d-r2a
Lane: normal, Sonnet.

Size: 5 files, 120 lines
Design: frozen spec `docs/briefs/ev-d-r2-spec/*.json` on branch brief/ev-d-r2a (`git fetch origin brief/ev-d-r2a && git show FETCH_HEAD:docs/briefs/ev-d-r2-spec/ev-d-scope-sheet.json`). One entry per element with x, y, w, h and CSS. Grep, do not read whole. Viewport 390x844.

## Inventory first
Write INVENTORY.md coverage into the PR text: each of the 4 screens below, "n of 4 covered".

## Goal
Flag `organiserMatchEventPage` screens differ from the frozen frames. Fix CSS only. All paths under src/modules/organiser/p3/v2/. px only (phones use a 13.5px root). Flag-off screens must not change.

## 1. ev-d-undo-ask
The sheet title "Undo your changes to Fri 11 Dec?" must WRAP to two lines. Delete the last line of nightChanged.css (`.ev2-sheet.nc .ev2-sheet-title { flex: 1 1 0; ... white-space: nowrap; }`). Frame: "Undo your changes to Fri 11" / "Dec?", Close stays right, vertically centred.

## 2. ev-d-scope-sheet (class sheet, teacher rows)
Live sheet is about 27px too tall. Targets, measured from the top of the "Teachers" label (spec y 490.3, h 16.2):
- first row (Ana) starts directly under the label: +16.2, height 57
- second row (Marco, pending invite) +73.2, height 61
- both rows: `box-sizing: border-box; padding: 8px 0;` and a 1px bottom divider #e8e2dc, inside those heights
- "+ Add a teacher" +142.2 (8px under the last row), height 48
- "This changes Fri 11 Dec only." +200.2; "Publish change" +227.7
The two rows come from different components (PeopleGroup `.pm-rows.pm-people` and ClassInvites `.pm-rows`), with wrappers and flex gaps between them. Find what adds the extra space and remove it. Scope every rule to the session sheet (`.ses-sheet`), so claim rows and invite sheets that also use `.pm-rows` do not change.

## 3. ev-d-date-sheet and ev-d-date-empty
Date input bottom to "Save the date" top is 8px live, 10px in the frame. Frame numbers: sheet height 227 (date-sheet) and 287.3 (date-empty), header h40, input starts 13px under the header and is 80 high, button 10px under the input. In date-empty the "Add a date." line sits 25px under the input, button 25px under that line. Sheet is WhenSheet.tsx with firstDate.css (`.fd-ev`). The Repeats sheet shares `.fd-ev` and already matches: do not change it.

## Files (max 5)
- v2/nightChanged.css
- v2/sessionSheet.css
- v2/people.css
- v2/firstDate.css
- one of v2/SessionSheetV2.tsx or v2/WhenSheet.tsx, only if CSS alone cannot do it

## Do NOT touch
Any fixture or test-fixture file (another worker owns src/modules/organiser/p3/r4/__fixtures__/). No behaviour change.

## Done when
CI is green. Push once, `[worker-done <ticket>]` in the last commit subject. Never merge, approve or apply.
Read this brief with `git fetch origin brief/ev-d-r2a && git show FETCH_HEAD:docs/briefs/ev-d-r2-a.md`. Never run `gh api`.

## Verified on real data
- Shapes surveyed: none needed (CSS only, no query or save change).
