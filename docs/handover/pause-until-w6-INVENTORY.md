# pause-until W6 INVENTORY: paused card width

Base: origin/main aadb426. Flag: `flags.pauseUntil` (the card renders only when `pausedCardShows(ws, today, flagOn)` is true, `PausedCard.tsx:19`).

## Card states (all share ONE outer box: `div.grp[data-testid=paused-card] > section.pu-paused`)

| State | Where | Width source |
|---|---|---|
| Date set (Back on <day>) | `PausedCard.tsx:85-89` `.pp-target` | section content box |
| No date (Not sure yet + Add a back-on date) | `PausedCard.tsx:90-94` `.pp-card` | section content box |
| Kept (email Keep link, `data-kept=true`) | `PausedCard.tsx:39,86,91`; css `eventStatus.css` `.pp-target[data-kept]`, `.pp-card[data-kept]` | same box, border colour only |
| Busy (Resuming / picker busy) | `PausedCard.tsx:96` (`resuming`), `:100` (`busy` into `PauseUntilSheet`) | button text only; sheet is a separate overlay |
| Failure (picker error) | `PausedCard.tsx:100` `failure={fail}` inside `PauseUntilSheet` | sheet overlay, not the card; width unaffected |
| Not paused any more | `EveryBody.tsx:356` `p.pp-note` after the card unmounts | not the card |

## Wrappers that set x / width (outside in)

1. `EditorV2.tsx:224` page div `.ev2.ev2-page` (+ `.evs-page` when `flags.organiserMatchEventPage`).
   - `eventShell.css:1` `.p3-frame .ev2.ev2-page.evs-page { padding: 10px 16px 16px }` -> 16px gutter (shell on).
   - `v2.css:115` `.ev2.ev2-page { padding: 16px 0 24px }` -> 0 side gutter on phones (shell off).
2. `EditorV2.tsx:277` `div[data-ev2-slot]` -> no padding.
3. `EveryBody.tsx:352-354` fragment -> no box.
4. `PausedCard.tsx:79` `div.grp` -> `v2.css:181` `.ev2 .grp { padding: 0 16px }`. **This is the extra 16px.**
5. `PausedCard.tsx:80` `section.pu-paused` -> `eventStatus.css:94` padding 16px, border 1px.

Live (shell on): 16 + 16 + 1 + 16 = buttons at x=49, 390 - 2*49 = 292px. Mockup v5: buttons at x=33, 324px.

## GAPs

- GAP 1 (fixed in W6): with the shell on, `.grp` doubles the page gutter. Same cause the Pause/end block already fixed with `eventShell.css:24` `.evs-page .grp[data-testid='every-end'] { padding: 0 }`.
- GAP 2 (not a gap, by design): shell OFF has no page side gutter, so `.grp`'s 16px IS the gutter there; the W6 rule is scoped to `.evs-page` so the shell-off card is unchanged.

Coverage: 6/6 states listed, 5/5 wrappers cited, 2 GAPs (1 fixed, 1 by design).
