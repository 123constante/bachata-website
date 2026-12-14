Branch: claude/review-3178-r1
Size: 1 file, 120 lines
Brief-version: 2
Design: none (review)

# Review of PR bachata-website#3178: All dates list and "Extra" mark (organiser editor)

Head to review: cd83d90d193557960e4b4c00b80e64f4bf5d565d (branch claude/extra-date-s4a-list).
Build brief: `git fetch origin brief/extra-date-s4` then `git show FETCH_HEAD:docs/briefs/extra-date-s4a-list.md`. Frozen spec: `docs/design/extra-date/` on the same branch (frames 28-33).
Flag `organiserExtraDate` is off in production.

## What main lacks
- changes: `src/modules/organiser/p3/v2/datesSheet.css` new file for the list and the Extra pill -- grep: datesSheet.css

## Check
- With the flag off, every screen renders exactly as on main (both touched screens and the non-shell title line).
- List: coming nights only, soonest 20 then "Show more"; year shown for a later year; London midnight and clock change; 0, 1, 20, 21 and 100+ dates; cancelled dates; a date that is both extra and cancelled.
- "Extra" mark only for hand-added dates, only on organiser screens.
- "+ Add a date" greyed by the same rule and wording as the add form (shared/addDate.ts), never a control that cannot work without a reason.
- Sizes and text against the spec json.
- Run the branch tests and `npx tsc --noEmit -p tsconfig.app.json` on the branch files.
- A second PR (claude/extra-date-s4b-remove) also edits `p3/v2/EditorV2.tsx`: note any clash risk.

## Files
docs/review/3178-r1.md

## Output
docs/review/3178-r1.md on branch claude/review-3178-r1, first line `Reviewed head cd83d90d193557960e4b4c00b80e64f4bf5d565d.`, then headings `## Verdict: PASS` or `## Verdict: FAIL`, `## Hard-tier: PASS` or `## Hard-tier: FAIL`, `## Findings` (blocking first, then nits, each with file:line and a failing case), `## Verified`, `## Not verified`. Change no code. Never merge or approve.
