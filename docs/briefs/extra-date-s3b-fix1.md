# Brief: extra date S3b fix1: review round 3 findings and two red unit tests (flag organiserExtraDate, off)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (#3163).
Size: 5 files, 200 lines
Design: docs/design/extra-date/ on branch brief/extra-date-s3b (same specs as S3b); mockup texts below are exact.

## Goal
PR #3163 passes its unit tests and review. Head when written: 9a2640118.

## What main lacks
- the add form cannot show a failed bring-back -- grep: bringBackError

## Step 0: inventory first
Before changing code, write INVENTORY.md in your scratch area (not committed): every field, state and option of the add-date form and button (admin app, current Website, public page), file:line cited, GAPs listed. End your final message with a coverage count (items built / items listed).

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx (new)
- src/modules/organiser/p3/v2/addDate.css (new)
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/__tests__/addDateForm.test.tsx (new)
- src/modules/organiser/shared/addDate.ts (new)

(The first, second, fourth and fifth are new against main; they exist on the branch.)

## What to build
A. CI "unit (Europe/London, full)" is red, both in src/modules/organiser/__tests__/consistency.matrix.test.tsx (do not edit that test):
   - shared/addDate.ts holds a raw U+2019: write it as a ’ escape.
   - p3/v2/AddDateForm.tsx and shared/addDate.ts each detect version_conflict themselves: use selfServeErrors.isVersionConflict.
B. Review findings:
1. Note under the title, exactly: "Filled in like your usual event. Change only what is different. Dancers see nothing until you tap Add."
2. "Bring it back" must not fail silently: ask first with the editor&rsquo;s existing bring-back confirm sheet; a failed save shows its error inside the form (name the state bringBackError); a date not found in the loaded dates gets a line, never nothing. Do not claim success before the save returns.
3. Event-page look: the greyed-button line must sit at x=16, not x=32 (no side margin of its own there). Specs 12, 13, 14, 49.
4. Online-sales line margin 8px 0 (spec 02).
5. Floating button shadow 0 6px 18px rgba(..,.3) as the mockup (C: colour as now).
6. Before any tap, the form shows the problem and disables the button (except where a control is offered) for: past day "That day has passed. Pick today or later."; more than 12 months ahead "That is more than a year away."; day with a cancelled date "<day> is cancelled." + "Bring it back"; day already taken "<day> already has a date." + "Open that date". This also covers a date restored from sessionStorage.
7. After a version conflict the button stays disabled until the reload has landed.
8. After the sign-in trip the form reopens by itself with the chosen date.
9. Venue tile never blank: show the series venue name; while loading "&hellip;"; unknown id "Venue not set".
10. Tests: flag off renders nothing (render it, not just the default value); version conflict; phone Back closes the form; bring-back success and failure; each pre-tap state in 6.
C. Delete docs/briefs/extra-date-s3b-handover.md and docs/briefs/extra-date-s3b-fix1-handover.md if present; write no handover file when the work is complete (report in your final message).

## Do NOT touch
The density-exempt calendar files, src/components/ui/dialog.tsx, consistency.matrix.test.tsx, supabase/**, migrations, workflows, scripts/**, .env*.

## Done when
vitest on src/modules/organiser (all of it, not only v2 and shared) green; npm run check:knip and check:mojibake pass; tsc 0 errors in touched files; last commit subject ends with the [worker-done ...] marker. Do not edit the PR title or body.
