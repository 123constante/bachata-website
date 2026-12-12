# My events: paused, live again, finished and removed states

Size: 4 files, 360 lines

Start from `main` AFTER website#3080 is in it (the flag `organiserMatchEventPage` comes from there). Everything below is behind that flag; flag off renders exactly today's DOM and words.

Files (under `src/modules/organiser/p3/r4/`): `R4EventsMatch.tsx`, new `MatchStates.tsx` (the new blocks), `r4EventsMatch.css`, new `__tests__/matchEventStates.flag.test.tsx`. No other source file.

## Rules

- Restart actions use the command the event page already uses for its "live again" row (find the `onLive` handler wired into `p3/v2/EndCard.tsx` and `shared/seriesCommands.ts`, `lifecycleCommand('live')` / `series.resume_run`). Use the same command for the same lifecycle. Do not invent one. Show the refusal words from the shared error mapping (`shared/selfServeErrors.ts`); on any error the block stays and the button can be tapped again. Disable the button while sending.
- Only page role `owner` or `manager` gets the "Start it again" and "Make it live again" buttons (server refuses others). Others see the words without the button.
- After success refresh the home read so pills and dates are current.
- Words: straight from this brief. Use HTML entities for punctuation in JSX.

## 1. Paused (series or one-off with `lifecycle === 'paused'` shown as the head of the screen)

- Name row pill reads `Paused` (not today's word), white on `#b3261e`.
- In place of the Share button, a block: title `<name> is paused`; line `Dancers cannot see your coming dates or buy tickets.` (one-off: `Dancers cannot see it or buy tickets.`); button `Start it again`.
- "Edit every <weekday>", dates, Next party, Past parties stay as today, below it. A paused event with no dated night still shows the block.

## 2. Live again (after "Start it again" succeeds)

Name row pill `Live`, the Share button, then a bold line `Event is live again` (margin 15px 0), then "Edit every <weekday>".

## 3. Finished (router state `{ p3Finished: <seriesId> }`, set by the event page when it ends a series)

Under the chips, instead of that series' name row, Share, "Edit every" and dates: a green block with a grey pill `Finished`, title `<name> has finished`, button `Make it live again` (outline), button `Add an event` (dark, goes where `addNew` goes), text button `See past events` (opens the Past parties list). Next party and Past parties stay below. Without that router state nothing new shows. Read the state once, keep it in component state, then drop it from history (same way `RemovedToast` does in `r4Notices.tsx`).

## 4. Removed (router state `{ p3Toast: 'Removed from your events.' }`)

With the flag on, `R4EventsMatch` shows these words as a green block under the chips (where chips would be when there are none), not as the floating `r4-toast`. Flag off: `RemovedToast` as today.

## 5. "Edit every <weekday>"

With the flag on the link is `P3_PATHS.event(id)` plus `?tab=every`.

## Spec values (390 wide, px, from the frozen drawing)

Column is 358 wide. Ink `#1d0a03`, mute `#6b5f57`, line `#e8e2dc`, primary `#b9481a`. All text Inter Variable, line-height 1.35.

- Block (all three): radius 12, padding 10px 12px, margin 0 0 12px, centred text, font 15px weight 600.
- Paused block: background `#fbeadf`, colour ink. Title 22px / 29.7px weight 900. Line 13px / 17.55px weight 600 mute, margin 0. Button full width, height 52, radius 14, no border, background primary, white 15px weight 700. No gap between title, line and button.
- Finished block: background `#e6f4ea`, colour `#17713a`. Pill: inline, 12px weight 700, padding 4px 10px, radius 99, background `#e8e2dc`, ink. Title 22px weight 900 green, margin 8px 0 0. Outline button: height 48, radius 14, border 2px solid primary, transparent, primary 15px weight 600, margin 12px 0 10px. "Add an event": height 52, radius 14, background ink, white 15px weight 700. "See past events": height 40, no border or background, primary 15px weight 600.
- Removed block: background `#e6f4ea`, colour `#17713a`, height comes to 40.3.

The last margin inside a block is 0 unless stated. Scope every new CSS rule under `.r4me` so nothing else changes; the site html font-size is 13.5px, so no rem.

## Tests (must fail on unfixed code)

Flag on: each of the 4 states renders its words; non-owner sees no restart button; a failed restart keeps the block and shows the error; "Edit every" href ends `?tab=every`. Flag off: paused series and `p3Toast` render as today. Include a paused one-off and a paused series with no next date.

Run `npx tsc --noEmit -p tsconfig.app.json` (0 errors in your files) and the organiser tests. Leave a handover at `docs/briefs/HANDOVER-ev-shell-w3.md`.
