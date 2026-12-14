# Extra date S4a fix 3: picking a date from "All dates" does nothing

Size: 4 files, 120 lines
Design: docs/design/extra-date frames 28-33 (on branch brief/extra-date-s4)

Branch: claude/extra-date-s4a-list (PR #3178). Flag `organiserExtraDate`. With the flag off nothing may change.

## Bug 1 (blocks): a picked date does not stick
Seen on the deployed preview at 390x844, weekly event: open "More dates", tap the second row (22 December). The list closes but the editor still shows 15 December (the first night). The previous head (3f643e8df) worked, so the history entry added in `DatesSheet.tsx` (pushState + popstate + `history.back()`) fights the router's `setParams(..., { replace: true })` in `EditorV2.tsx` `pickFromSheet`.

Fix it so that the router owns the history entry, or in any other way that meets all of these:
- Picking any row shows that night, and the URL carries `night=<id>`.
- Phone Back with the list open closes the list only; same page, same night.
- The "‹ Back" link does the same.
- "+ Add a date" in the list closes it and opens the add form; the form stays open.
- "Show N more" keeps the list open.
- No extra history entry is left that reopens the list or leaves the page unexpectedly.

Tests must use a real router (`BrowserRouter` in jsdom, so real history and popstate), render the editor or the same wiring as `EditorV2`, and cover each line above. Show that the pick test fails on the current head.

## Bug 2: the header is squashed
`.ev2-sheet-head` in the full page renders about 20px high, not 40px: the panel is a flex column and its children shrink. So the title sits 10px above the "‹ Back" link and everything below is 20px higher than frame 28. Stop the children shrinking (`flex-shrink: 0`, under `.ds-page` only).

## Bug 3: "+ Add a date" looks light
On the preview it renders in the page font at regular weight. Frame 28 shows Inter 700. Give `.ev2-sheet.ds-page .ds-add` (and `.ds-more`) the Inter family explicitly and make sure the 700 / 600 weight wins.

## Review r3 (docs/review on claude/review-3178-r3): same PR, fix too
- **B1 (blocker):** "+ Add a date" in the list (`DatesSheet.tsx` ~59) closes the list and opens the form in one click. The list cleanup calls `history.back()`, which arrives late; the add form (`AddDateForm.tsx` ~161) has by then added its own entry and Back listener, so it closes at once and clears its stored date. The same delayed Back is the likely cause of Bug 1. The test must use the real add form and a real, delayed `history.back()`.
- **Font:** the hint, "+ Add a date", "Show N more dates" and the finished-event line fall back to the system font: `Inter` is not loaded, only `Inter Variable`. Set `font-family: 'Inter Variable', Inter, system-ui, sans-serif` on `.ev2-sheet.ds-page .ev2-sheet-body` and keep `inherit` on the buttons. This replaces the family wording in Bug 3.
- **Night look flag:** `look.css` rules for sheet title, panel and hint are exactly as specific as the new `.ds-page` ones. Add one more class to the new selectors so order does not matter.

Do not edit other sheets. Another session works on the organiser screens: keep any `EditorV2.tsx` change to the dates-list wiring only.

Write docs/briefs/extra-date-s4a-fix3.handover.md: what was done, what was not verified.
