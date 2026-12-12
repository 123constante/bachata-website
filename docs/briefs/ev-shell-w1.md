# New event page, part 1: the frame (header, date row, bottom buttons)

Repo `123constante/bachata-website`, base `main` (at or after 72e05d4b3).
Size: 5 files, under 350 lines.

New flag `organiserMatchEventPage` = `import.meta.env.VITE_ENABLE_ORGANISER_MATCH_EVENT_PAGE === 'true'` in `src/lib/featureFlags.ts`. Off everywhere. With the flag off, `EditorV2` must render exactly today's DOM.

All paths below are under `src/modules/organiser/p3`. Use the CSS values exactly: the screen is compared pixel by pixel with the owner's drawing at 390x844. Use px, never rem (the site's html font-size is about 13.5px on phones). Font: `'Inter Variable'`.

## Files
1. `src/lib/featureFlags.ts`
2. `v2/EventShell.tsx` (new)
3. `v2/eventShell.css` (new)
4. `v2/EditorV2.tsx`
5. `v2/__tests__/matchEventShell.flag.test.tsx` (new)

## With the flag on
`EditorV2` drops the `&larr; Events` link, the This night / Every <day> tabs, the date chips row, the `ev2-title` and the `ev2-scope` line. It keeps every body component under `[data-ev2-slot]`, the `?night=` and `?tab=every` handling, `GoLiveBar`, the sheets, the toast, `DatesSheet` and the add-a-date card for a one-off with no dates. Do not restyle the bodies; later briefs replace them.

### Page
White `#fff`, text `#1d0a03`, `font: 15px/1.35`, padding `10px 16px 20px`, plus bottom space so the fixed footer never covers content.

### Top row (min-height 40px, flex, space-between, centred)
- Left: link `‹ My events` (write it as `&lsaquo; My events`) to `P3_PATHS.events`: `#b9481a`, weight 600, min-height 40px.
- Right: status pill: 12px/16.2px weight 700, padding `4px 10px`, radius 99px.

One exported pure function gives the pill word and style (table-test it):

| lifecycle_status | word | style |
|---|---|---|
| live | Live | text `#17713a` on `#e6f4ea` |
| paused | Paused | `#fff` on `#b3261e` |
| draft | Draft | `#1d0a03` on `#e8e2dc`, nowrap |
| ended | Finished | as Draft |
| rejected | Not approved | as Draft |
| pending_review | Being checked | as Draft |
| night view and the picked date is cancelled | Cancelled | as Paused (wins over the rows above) |

Any other value: show no pill. Do not reuse the words in `model/status.ts`.

### Date row (flex, space-between, gap 8px, margin `2px 0 14px`)
Centre column (flex 1, centred): line 1 23px weight 700, letter-spacing -0.01em; line 2 12px `#6b5f57`, the series name.
- Weekly, night view: line 1 is the picked date as `Fri 11 Dec`. Arrows each side: 44x44, border `1px solid #e8e2dc`, radius 12px, 20px `&lsaquo;` / `&rsaquo;`, labels "Earlier date" / "Later date". They step through `coming` (all upcoming dates) with the existing `pickNight`. Disabled at either end, opacity .3.
- Weekly, `?tab=every`: line 1 `Every Friday` (the existing `day`), no arrows.
- One-off: line 1 the date as `Sat 19 Dec`, no arrows. No date: the series name, no line 2.
Short day and month names come from `WEEKDAY_NAMES` / `MONTH_NAMES` (3 letters).

### Footer (fixed to the bottom, full width of the page column)
`#fff`, border-top `1px solid #e8e2dc`, padding `10px 16px` (plus `env(safe-area-inset-bottom)`), two equal columns, gap 8px, both min-height 52px, radius 14px, 15px.
- Left: `See it as dancers see it`: border `1px solid #e8e2dc`, white, weight 600, line-height 1.2, padding `4px 8px`. Opens `publicPageOf(ws).href` from `data/eventPage.ts` (night view of a weekly event adds that night's `?occurrenceId=`).
- Right: `#1d0a03`, white, weight 700. Text: `Share Fri 11 Dec` (night view and one-off, the same short date) or `Share the event` (every view). Opens a `V2Sheet` with the link in a tappable box and a Copy link button, same behaviour and copy strings (`V2.shareNight`, `V2.shareLine`, `V2.copyLink`, `V2.linkCopied`, `V2.linkBlocked`) as `ShareSheet` in `v2/NightHub.tsx`.
- When `publicPageOf(ws).href` is null: both buttons disabled at opacity .45 and a line under them (13px `#6b5f57`, centred, margin-top 8px) with the reason `publicPageOf(ws).why`. For a draft the line is exactly `Dancers can see it once it is live.`

## Tests
Flag off: tabs, chips, title and back link as today. Flag on: the pill table (every lifecycle, weekly and one-off, cancelled night); arrows move `?night=` and disable at the ends; every view and one-off headings; footer texts; disabled with reason when there is no public page.

## Done when
CI green. Edit source files over 2 KB with `scripts/safe-edit.py`; new files with `scripts/safe-write.py`. HTML entities in JSX, no raw typographic characters. Fill the PR body's "Verified on real data" and "Phone QA" blocks honestly.
