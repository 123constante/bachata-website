# ev-shell W5a: the night page body is a timeline

Size: 5 files, 400 lines
Design: owner-approved frozen mockup `night-timeline.html`; the CSS and visible text to match are in this brief. Flag `organiserMatchEventPage`; flag off must keep today's DOM and words.

Never run `gh api`. All paths are under `src/modules/organiser/p3`.

## First: INVENTORY.md
Write `INVENTORY.md` (scratch file, do not commit): one row per element of the night page below (timeline block, person pill, end time, add button, five chips, cancel night, each sheet they open): which existing component draws it, and GAPs. End with a coverage count and paste it in the PR body.

## Build
Scope: `organiserMatchEventPage` on AND the night view (`!every`), weekly and one-off.
1. New `v2/NightBody.tsx` + `v2/nightBody.css`; add `v2/nightBodyModel.ts` only if the five-file cap allows (your files: these, `v2/EditorV2.tsx`, `new/SheetSession.tsx`, one test). Another worker (W5c) is changing `r4/`, `v2/StatusSheets.tsx`, `v2/EventStatusSheets.tsx`, `v2/eventStatus.css`: do NOT touch those.
2. Timeline: REUSE `NightTimeline` / `timelineRows` from `new/SheetSession.tsx`. Person avatars and tags go in through a new optional prop; the new-night screen must render exactly as today. The night's sessions come from the same read and save through the same commands the current night editor uses (find how `v2/EveryBody.tsx` edits the programme with `SessionSheetV2`, about lines 60-150 and 315, and use its night context). Tap a block opens that session; "+ Add a class or party" adds one.
3. Chips under the timeline, in this order: Venue, Tickets, Flyer / Video, Description. They open `WhereSheet` (mode night), the tickets screen (`onOpenTickets`), `FlyerSheet` (flyer and video), `AboutSheet` (mode night), with the same save and "back to usual" behaviour as `v2/NightCard.tsx` has now.
4. `v2/EditorV2.tsx` (about lines 177-187): when the flag is on, render `NightBody` instead of `NightCard` and `OneOffBody` for the night view. KEEP `NightHub`, `GoLiveBar` and the cancel night / bring back area (`NightCancelArea` from `v2/CancelNight.tsx`, inside NightBody) so nothing is lost. A cancelled or finished night still says so and can still be brought back.
5. One test file: flag on draws the timeline and the five chips and no `NightCard`; flag off is unchanged; an empty programme shows only the add button and chips.

## Look (px values, 390x844)
Font `'Inter Variable'`. Colours: ink #1d0a03, mute #6b5f57, line #e8e2dc, orange #b9481a, class bg #fbeadf, party bg #ece8fb, party ink #2f2370, soft #f7f4f1.
- Slot: grid `46px minmax(0,1fr)`, column-gap 8px. Time: 13px, 700, padding-top 11px, tabular figures.
- Cols: flex, gap 6px, margin-bottom 6px.
- Block: flex 1, column, gap 2px, radius 16px, padding 10px 12px, class bg; party bg and party ink for a party. Title 16px/21.6px 700. Line "to 9pm . Beginner" (middle dot) 12px mute.
- Person pill: inline-flex, gap 6px, min-height 40px, radius 99px, white bg, padding 0 12px 0 5px, 700 14px; pills wrap, gap 6px, margin-top 6px. Face: 30px circle, #0f766e, white, 12px 700, initials. Tag under an unconfirmed name: 12px mute, one of "Invited", "Not claimed", "Expired".
- End row: the last time (e.g. "2am") in the time column.
- Add button: full width, min-height 48px, margin-top 8px, 1.5px dashed #d9b7a3, radius 16px, orange, 700, "+ Add a class or party".
- Chips: flex-wrap, gap 6px; each 1.5px solid line border, radius 99px, min-height 40px, padding 8px 13px, 600 14px; first row Venue Tickets Flyer, second Video Description.
The frame `ev-night` reads: 8pm "Beginners class" "to 9pm . Beginner" (Ana; Marco, Invited) / 9pm "Improvers class" "to 10pm . Improver" (Sofia, Not claimed; James, Expired) / 10pm "Social" "to 2am" (DJ Leo) / 2am / + Add a class or party / chips.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Anything you cannot draw without more files: do not edit them, list it in the PR body. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
