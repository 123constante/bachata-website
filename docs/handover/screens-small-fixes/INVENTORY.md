# Inventory: screens-small-fixes

Brief: `docs/briefs/screens-small-fixes.md` (branch `brief/screens-small-fixes`). Look only.

## Place 1: Festival days sheet (`src/modules/organiser/p3/r4/R4FestivalTop.tsx`)

| # | State | Where | Before | After |
|---|-------|-------|--------|-------|
| 1 | Sheet closed (default) | `R4FestivalTop.tsx:41,78` (`daysOpen` false) | nothing rendered | unchanged |
| 2 | Sheet opened from a day square (one square: loading / read error / no public page) | `R4FestivalTop.tsx:61` -> `:78` | round &times; + grab handle | "Close" word button, no grab (`V2Sheet.tsx:49,53-54`) |
| 3 | Sheet opened from a day square (several squares, end read OK) | `R4FestivalTop.tsx:56-71` -> `:78` | round &times; | "Close" word button |
| 4 | Close tapped | `V2Sheet.tsx:54` `onClose` | closes | closes (same handler) |
| 5 | Scrim tap / Escape | `V2Sheet.tsx:31,47` | closes | unchanged |
| 6 | Range line + Ask the team link | `R4FestivalTop.tsx:79-81` | shown | unchanged |

GAP (fixed): states 2-3 showed the round X while every other organiser sheet (`EventShell.tsx:69`, `PastSheets.tsx:41`,
`SessionSheetV2.tsx:174`, ...) shows a "Close" word. `V2Sheet.tsx` not edited.

## Place 2: "Add a date" row, one-off event with no dates (`src/modules/organiser/p3/v2/EditorV2.tsx`)

| # | State | Where | Before | After |
|---|-------|-------|--------|-------|
| 7 | Weekly event | `EditorV2.tsx:243` (`!weekly`) | row not shown | unchanged |
| 8 | One-off with one or more dates | `EditorV2.tsx:243` (`dates.length === 0`) | row not shown | unchanged |
| 9 | One-off with no dates, old look (`organiserLookNight` off) | `EditorV2.tsx:243-250`, card `v2.css:179` | button default layout, squashed left | full width, words left, chevron right (`v2.css` `.ev2-page .card > .row`) |
| 10 | One-off with no dates, night look (`ev2-look`) | same, card `look.css:29` | squashed left | same row layout inside the rounded card |
| 11 | Row tapped | `EditorV2.tsx:245` opens the dates sheet | opens | unchanged |
| 12 | `.row` inside sheets | `v2.css:203-207,249-250` (`.ev2-sheet`) | sheet layout | unchanged (new rule is scoped to `.ev2-page .card > .row`; sheets are portalled to body, outside `.ev2-page`) |

GAP (fixed): states 9-10 had no `.row` rule outside `.ev2-sheet`. `EditorV2.tsx` not edited (classes exist).

covered 12 of 12

## Place 3: every `V2Sheet` caller that passes `closeWord` (brief 2)

Default rule added: `v2.css` `.ev2-sheet-close-word` (one class, lowest specificity; every scoped rule below is 2+ classes or a later, equal-or-higher selector, so it still wins).

| # | Caller (file:line) | Class that styles its close word | Changes from default rule? |
|---|--------------------|----------------------------------|----------------------------|
| 1 | `v2/FlyerSheet.tsx:193` | `.fl1` `flyerSheet.css:6` | Partial rule: now also padding 0, Inter font family, pointer cursor (was browser button defaults) |
| 2 | `v2/OrgSheet.tsx:88` | `.org-sheet` `orgSheet.css:6` | No (full) |
| 3 | `v2/VideoSheet.tsx:97` | `.vs1` `videoSheet.css:5` | Partial rule: same as #1 (padding 0, Inter, pointer) |
| 4 | `v2/EventStatusSheets.tsx:25` | `.evs-sheet` `eventStatus.css:6,35` | No (full) |
| 5 | `v2/EventShell.tsx:69` | `.ses-sheet` `sessionSheet.css:6` | No (full) |
| 6 | `v2/ClassInvites.tsx:128` | `.pm-sheet` `people.css:27` | Partial rule: now also min-width 52, padding 0, line-height 25.65, Inter, pointer |
| 7 | `v2/ClassInvites.tsx:202` | `.pm-sheet` `people.css:27` | Partial rule: same as #6 |
| 8 | `v2/NightChanged.tsx:200` | `.nc` `nightChanged.css:8` | No (full) |
| 9 | `v2/RemoveExtra.tsx:110` | `.cn1` `cancelSheets.css:6` (`rx1` adds nowrap) | No (full) |
| 10 | `v2/RepeatSheetV2.tsx:39` | `.fd-sheet.fd-ev` `firstDate.css:36` | No (full) |
| 11 | `v2/WhenSheet.tsx:142` | `.fd-sheet.fd-ev` `firstDate.css:36` | No (full) |
| 12 | `v2/SessionSheetV2.tsx:174` | `.ses-sheet` `sessionSheet.css:6` | No (full) |
| 13 | `v2/VenueFind.tsx:114` | `.vf-sheet` `venueFind.css:5` | No (full) |
| 14 | `v2/CancelNight.tsx:63` | `.cn1` `cancelSheets.css:6` | No (full) |
| 15 | `r4/PastSheets.tsx:41` | `.pst-sheet` `pastSheets.css:6` | No (full) |
| 16 | `r4/PastSheets.tsx:73` | `.pst-sheet` `pastSheets.css:6` | No (full) |
| 17 | `r4/R4FestivalTop.tsx:78` | NONE (the fixed gap) | Yes, intended: now terracotta 19px/600, 40px tap height |

Sheets that change slightly because their scoped rule sets only some properties: #1, #3 (padding, font family, cursor), #6, #7 (min-width, padding, line-height, font family, cursor). All four already set colour, size, weight, min-height, no background and no border, so the look is the same; only the hidden button padding goes to 0.

covered 17 of 17
