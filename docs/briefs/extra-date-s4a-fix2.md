# Extra date S4a fix 2: "All dates" must match frames 28 and 29

Branch: `claude/extra-date-s4a-list` (PR #3178). Everything stays behind `flags.organiserExtraDate`; with the flag off nothing may change.

Size: 5 files, 150 lines
Design: frozen mockup frames docs/design/extra-date/28..33 (branch brief/extra-date-s4)

Read first: `docs/review/3178-r2.md` on branch `claude/review-3178-r2` (section "Screens"), and the frozen frames with their exact CSS: `docs/design/extra-date/28..33*.json` on branch `brief/extra-date-s4`. The frames win over the earlier brief's word "sheet".

Changes (flag on only):
1. "All dates" is a full page, not a bottom sheet: no scrim, no round X; a "‹ Back" link top left and a centred bold "All dates" title, sizes and colours from frame 28. "‹ Back" and the phone Back button both close it.
2. Rows are flush to the 16px gutter with separator lines only: no bordered card, and no `.ev2-sheet .card .row` padding leaking in.
3. Inter, using the already loaded `"Inter Variable"` family as the add form does; weights as in the frames (dates 600, add button 700, pill 700, "Show N more dates" 600).
4. Gap from the hint to the dashed button as frame 28 (10px).
5. `.x-pill` sets `letter-spacing: normal` and its own font family, so it does not look squeezed inside the night title.
6. Frames 30 (nothing coming) and 33 (finished event) match too. Frames 31 and 32 (loading, did not load) apply only if this list can be in those states; if it cannot, say so in the handover.

Files (at most 5): `src/modules/organiser/p3/v2/DatesSheet.tsx`, `datesSheet.css`, `V2Sheet.tsx` only if a full-page variant needs it (other sheets unchanged), the existing test for this list, and a handover `docs/briefs/extra-date-s4a-fix2.handover.md`. Do not edit `EditorV2.tsx`.

Checks: unit tests for Back closing the page and for the flag-off sheet being unchanged; run the tests and `tsc` on the branch files; render at 390x844 and compare with frame 28 before pushing.
