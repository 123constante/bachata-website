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
