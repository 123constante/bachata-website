# New event page, part 2a: the status sheets (no commands)

Repo `123constante/bachata-website`, base `main` (at or after b72915611).
Size: 5 files, 400 lines
Design: owner-approved frozen mockup `night-timeline.html`, cases ev-end, ev-end-tonight, ev-pause-ask, ev-remove-ask, ev-remove-sold, ev-cancelall, ev-one-end. The CSS below is extracted from it.

Read this brief with `git fetch origin brief/ev-shell-w2a && git show FETCH_HEAD:docs/briefs/ev-shell-w2a.md`. Never run `gh api`.

Presentational sheets plus a pure model. Nothing renders them yet; part 2b wires them in behind the `organiserMatchEventPage` flag. No command is built or sent here.

All paths are under `src/modules/organiser/p3`. Px only, never rem. Font `'Inter Variable'`. HTML entities in JSX.

## First: INVENTORY.md
Before writing code, write `INVENTORY.md` (scratch file, do not commit): every state and option these sheets meet, from the admin app, the current Website (`v2/StatusSheets.tsx`, `v2/EndCard.tsx`, `data/eventPage.ts`) and the public page, with file:line and any GAPs. End with a coverage count (items covered of items listed) and paste that count in the PR body.

## Files
1. `v2/eventStatusModel.ts` (new): the words, the next-two-dates list, which parts each sheet shows.
2. `v2/EventStatusSheets.tsx` (new)
3. `v2/eventStatus.css` (new), class prefix `evs-`
4. `v2/V2Sheet.tsx`: add optional `closeWord?: string` and `className?: string`. With `closeWord`, the header is title plus a text button, and there is no grab handle. Without them the DOM is unchanged.
5. `v2/__tests__/eventStatusSheets.test.tsx` (new)

## Look (compared pixel by pixel with the owner's drawing at 390x844; use exactly)
Every sheet passes `closeWord="Close"`.
- Scrim `rgba(20,8,0,.45)`. Panel: `#fff`, radius `22px 22px 0 0`, padding `16px`, flex column, gap `10px`, max-height 94%, scrolls. Text `#1d0a03`, `15px/20.25px`.
- Header: height 40px, space-between; title `700 19px/25.65px`; Close: `600 19px/25.65px`, `#b9481a`, no border or background, 40px tall, right edge at the sheet padding. Gap below the header is only the 10px column gap.
- Paragraph (`.evs-p`): margin `15px 0`.
- `.evs-label` ("Last night"): bold 15px, margin `14px 0 8px`.
- `.evs-ask` ("Did tonight happen?"): `700 20px/27px`, centred, margin `14px 0 8px`.
- `.evs-row`: flex, gap 8px, equal-width buttons.
- `.evs-main`: width 100%, min-height 52px, bg `#1d0a03`, white, radius 14px, weight 700, 15px, centred. Red variant bg `#b3261e`.
- `.evs-ghost`: width 100%, min-height 48px, white bg, border `1.5px solid #e8e2dc`, radius 14px, weight 600, `#1d0a03`.
- `.evs-ghost.pri` and choice buttons: border `2px solid #b9481a`, text `#b9481a`; choice buttons padding `0 4px`, height 48px; pressed (`aria-pressed=true`) bg `#b9481a`, white.
- `.evs-quiet`: width 100%, min-height 44px, centred, no border or background, `#b3261e`, weight 600, `14px/18.9px`, margin-top 10px.
- Disabled confirm: opacity `.4`.

## Sheets and exact words
N = the series name. Weekday = e.g. `Friday`.

### End
Title `End N?`; one-off: `Pause or end N?`. Order:
1. `.evs-p` `Dancers will see it as finished.`
2. Weekly only: label `Last night`, then a choice row: `No more` (pressed by default) and the next two coming dates that are not cancelled, as `Fri 11 Dec` (fewer dates, fewer buttons).
3. Only when tonight is on AND `No more` is picked: `Did tonight happen?`, then a choice row `Yes, it ran` / `No`. Confirm stays disabled until one is pressed.
4. Main `Yes, end it` (margin-top 14px when the question is shown, else 0).
5. `.evs-ghost.pri` `Only a break? Pause it`, margin-top 10px (hidden when already paused).
6. Weekly only: quiet `Cancel every coming Friday instead`.
7. Always: quiet `Added by mistake? Remove it`.

### Pause
Title `Pause N?`. `.evs-p` `Dancers stop seeing your coming dates and cannot buy tickets. Tickets already sold are not refunded. You can start it again any time.` Main `Pause it`. Ghost `Keep it on`.

### Cancel all
Title `Cancel every coming Friday?`. `.evs-p` `Dancers will see each coming date is cancelled.` When sold > 0: `.evs-p` bold `#b3261e` `12 tickets sold.` (`1 ticket sold.`) then ghost `See buyers`. Red main `Yes, cancel them all` (margin-top 12px). Ghost `Back`. While the sold count is loading or failed, confirm is disabled and a line says which (failed: with a `Try again` button).

### Remove
Title `Remove N?`. `.evs-p` `It leaves your events and the calendar. Only the Bachata Calendar team can bring it back.` When `removePlan(...).stays`, use `REMOVE_STAYS_SUB` from `data/eventPage.ts` instead. When `removePlan(...).tonight`, the same `Did tonight happen?` question, confirm disabled until answered. Red main `Yes, remove it` (margin-top 12px). Ghost `Keep it`.

### Remove blocked (the server refused)
Title `Remove N?`. Input: the refusal message, plus whether every ticket price is 0.
- `series_has_sales tickets <date>`: `.evs-p` bold red `12 tickets sold, so it cannot be removed.` (count 0 or unknown: `Tickets are sold, so it cannot be removed.`), `.evs-p` `Refund the buyers first.` (all ticket prices 0: `Cancel those dates first.`), main `See buyers`, ghost `Keep it` (margin-top 10px).
- Any other refusal (`guest_list`, `raffle`, permission): one `.evs-p` with `removeBlocked(message, today)` from `data/eventPage.ts`, ghost `Keep it`, no See buyers.

## Every sheet
Props take `error?: string | null` (shown as `role="alert"`, red, above the main button) and `busy?: boolean` (confirm disabled). A sheet never closes itself on confirm; the parent does that after a successful save. Nothing the person picked is lost when an error shows. Export the prop types so part 2b can use them.

## Tests
Table-driven: weekly and one-off, live and paused, tonight on/off, sold 0/1/12/loading/failed, each refusal kind. End and Remove stay disabled until tonight is answered. `V2Sheet` without the new props renders as before.

## Done when
CI green. Source files over 2 KB via `scripts/safe-edit.py`, new files via `scripts/safe-write.py`. PR body "Verified on real data" and "Phone QA" blocks filled honestly (nothing renders this yet: say so).
