# ev-cancel: make the cancel screens match their pictures (flag organiserMatchEventPage)

Size: 5 files, 200 lines
Design: branch `brief/ev-cancel-fixtures`, file `docs/briefs/ev-cancel-fixtures-frames.md` (frames `ev-c-*`).

## INVENTORY.md step (do this first)
Write `INVENTORY.md` (scratch, not committed): each difference below, the file:line that draws it today, and a coverage count "N of 5 covered". Put the count in the last commit body.

## Rules
- Every change only when `flags.organiserMatchEventPage` is on. Flag off = today's screens, unchanged (R4EventsMatch may already be live behind another flag).
- Do not edit `v2/CancelNight.tsx` or `v2/V2Sheet.tsx` (another job has open PRs on them). In `v2/EditorV2.tsx` touch only the two toast arguments.
- Refund block: not built here.
- Paths are under `src/modules/organiser/p3/`.

## Differences (measured at 390x844, mockup against app)
1. Cancel sheets (`v2/cancelSheets.css`): from the sheet's top edge to the first line under the title the app is 4px taller than the picture. The picture's sheet is: padding 16px, column gap 10px, header = title 19px/700 + Close, header height at most 40px. Find what adds the 4px and remove it.
2. Reason list (same file, `.cn1-row`): each row has `border-bottom: 1px solid #E8E2DC`, min-height 56px, box-sizing border-box. Today no dividers.
   Also `.cn1-ghost` border is `1.5px solid #E8E2DC` (today 1px).
3. Cancelled date page (`v2/NightBody.tsx`, about line 262): the picture shows ONLY the date row above, then "This date is cancelled." (bold), "Dancers see: X" (one-off with a real reason only, as today), and the "Put <label> back on" button; then the page's bottom bar. So when the date is cancelled, render only `<NightCancelled>`: no sessions-locked line, no chips, no going row or tiles (`children`), no price / no-door links, no name/date rows (`after`).
   Exception: when `soldCount > 0` keep `children` under the block, so the organiser can still open the buyers.
4. No "Cancelled <date>" or "Brought back <date>" toast (`v2/EditorV2.tsx`, `cancelNight` and `bringBack`, about lines 141-172). A failed save must still show its error. The page's own "Back on." note stays.
5. Events list (`r4/R4EventsMatch.tsx`, `nightsOf`): cancelled dates are dropped today. Keep them as tiles that show "Cancelled" where the month goes (weekday, big day number, then "Cancelled", same text style as the month). The tile still opens that date. A one-off event that is cancelled shows the same.
   Check the series/one-off test (`isSeries`) still gives the right answer with cancelled dates counted.

## Tests
One test file: each of 2 to 5 with flag on and flag off. Organiser tests and `npx tsc --noEmit -p .` clean in touched files.

## Worker rules
Never run `gh api` (it hangs on a permission prompt). Read other branches with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.
