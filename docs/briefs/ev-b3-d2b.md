# ev-b3 D2b: past date sheet and past events sheet (new My events)

Size: 5 files, 300 lines
Design: owner-approved frozen mockup; every frame's text and CSS is in `docs/briefs/ev-b3-d2b-frames.md`.

Read both files with `git fetch origin brief/ev-b3-d2b && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- Only when `flags.organiserMatchEventPage` is on (`evp` in `r4/R4EventsMatch.tsx`). Flag off keeps today's DOM and words.
- HTML entities in JSX, never raw Unicode punctuation or emoji. CSS in px from the frames, font stack starts with "Inter Variable". Weekday and date words come from the data.
- Edit only the files listed. If a frame needs another file, name the frame and reason in the PR body instead.
- Read only: no save, no new RPC, no admin change.

## First: INVENTORY.md
Write `INVENTORY.md` (scratch file, do not commit): every state of both sheets, what data reaches it, which tap opens it, GAPs. End with a coverage count and paste it in the PR body.

## Build
Files: `r4/R4EventsMatch.tsx`, new `r4/PastSheets.tsx`, new `r4/pastSheets.css`, new `r4/__tests__/pastSheets.test.tsx`.

Sheet: reuse `V2Sheet` (`v2/V2Sheet.tsx`) with `closeWord="Close"`.

1. `ev-d-past-date`. A past (`old`) date tile on My events becomes a button that opens this sheet, not a link. Title = "Fri 4 Dec" style (weekday, day, month).
   - Sold and Came in: `fetchNightCount(seriesId, occurrenceId)` (`dash/pastNights.ts`). Show both tiles only when `ticketsSold` is a number above 0. null is never shown as 0.
   - Raffle winner: from `fetchRaffleNights` with `raffleNightsQueryKey` (`events/raffle/`), the night for that date. Show the tile only when there is a winner with a first name.
   - Each tile is a link to the night page (`P3_PATHS.eventNight`), so buyers and the raffle stay reachable.
   - Then "This event is over, so it can&rsquo;t be changed." A cancelled night says "This event was cancelled." instead and shows no tiles.
   - Loading: reuse the kit loading used on this screen. Read failed: plain error words and "Try again"; the sheet stays open.
   - A tile with no occurrence id: no reads, only the "over" line.
2. `ev-d-past-events`. "See past events" (`FinishedBlock` `onPast`) opens a sheet titled "Past events" with that series' past nights as grey tiles (`.dates`), from the same raffle-nights read (it lists every night): date before today, not cancelled, newest 12, shown oldest first and scrolled to the newest end. Tapping a tile opens the past date sheet. No past nights: say "No past events yet." Flag off keeps `setShowPast(true)`.

## Test
Table-driven: online sales with winner, sales without winner, no sales with winner, neither, cancelled night, no occurrence id, read error then retry, past events with 0, 3 and 30 nights, cancelled and future nights left out, flag off unchanged.

## Done when
`npm run typecheck` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
