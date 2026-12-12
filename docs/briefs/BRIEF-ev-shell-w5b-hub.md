# ev-shell W5b-hub: going row and Sold / Guests / In the raffle tiles

Size: 5 files, 400 lines. Flag `organiserMatchEventPage` (off); flag off keeps today's DOM and words.
Never run `gh api`. Paths under `src/modules/organiser/p3/v2`.
Files: `NightHub.tsx`, new `nightHub.css`, `GuestSheet.tsx`, one test. Do NOT touch `NightBody.tsx`, `nightBody.css`, `EditorV2.tsx`, `ClassInvites.tsx`.

Flag on, `NightHub` draws only (read the flag inside NightHub):
1. Going row (same data and sheet as `GoingCard`): button, margin-top 12px, 2px solid #e8e2dc, radius 18px, padding 10px 14px, min-height 56px; faces 30px circles #0f766e, white 12px/700, 2px white border, overlap -8px, "+N" last; then bold "5 going" 15px; chevron at the right.
2. Tiles: grid, gap 8px, margin-top 12px; 3 columns when the Sold tile shows, else 2. Each tile a button: 2px solid #e8e2dc, radius 18px, padding 14px, centred; number on top 34px/800 #1d0a03 line-height 37.4px; label below 15px/700 #6b5f57.
   - "Sold": `ticketsSold`; shown when new optional prop `online` is true (default: ticketsSold > 0); tap calls new optional prop `onOpenSold` (disabled if absent).
   - "Guests": the night's guest count (`useGuestRead`, `counts.names`); tap opens the existing guest sheet; same hide rules as `GuestRow`.
   - "In the raffle": entries (`useRaffleNights` + `rowFor`); raffle off shows "Off" over "Raffle"; tap opens `RaffleSheet`. Loading or error: no number that could be wrong, show a dash.
3. No money tile, no "This night" group, no inline Share button or line (the page footer already shares).
Font `'Inter Variable'`.

Test: flag on 3 tiles and 2 tiles, raffle off, taps open the sheets; flag off unchanged (existing `nightHub.test.tsx` stays green).
Done: CI green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
