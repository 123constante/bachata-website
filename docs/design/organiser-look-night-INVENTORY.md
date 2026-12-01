# Organiser look, group 4 part A (Night page): inventory

Source of truth: `src/modules/organiser/p3/r4/R4Night.tsx` (N), `r4NightModel.ts` (M), `R4CancelSheet.tsx` (CS), `R4NightRefund.tsx` (NR), `R4GuestList.tsx` (GL), `P3NightGoing` (`screens/P3Going.tsx:31`), `RaffleRow` (`events/raffle/RaffleParts.tsx:55`). Switch `organiserLookNight` (env `VITE_ENABLE_ORGANISER_LOOK_NIGHT`) OFF = all of this exactly as today. Mockup of record: screens 7, 9, 10.

Legend: KEEP = same control and test id; MOVE = same control, new place in the look; EXTRA = works today, mockup does not draw it, kept as an extra row or small line (GAP).

| # | Today (file:line) | New look (R4NightV2 / R4CancelSheetV2) |
|---|---|---|
| 1 | Back link "Events" (N:108) | KEEP, quiet link on top |
| 2 | Title = event name (N:111, M title) | MOVE: hero heading is the date line, full weekday; event name becomes the small kicker (same `r4-night-title` id on the date heading, name in `r4-night-name`) |
| 3 | Status pill (N:112, M pill) | EXTRA (GAP): small pill beside the kicker |
| 4 | When line "Friday 20 November, 21:00, Place" (N:114, M when) | MOVE: the sub line under the heading; falls back to the place when no date |
| 5 | Repeat line (N:115, M repeat) | EXTRA (GAP): stays as a line under the sub |
| 6 | Going block `P3NightGoing` (N:118-120) | KEEP: renders as today inside a card under the hero (people on sessions stay) |
| 7 | Tickets sold tile (N:123, M tiles 'sold') | MOVE: the BIG number; label "tickets sold"; zero shows "No tickets sold yet" line |
| 8 | Checked in tile (N:123, M tiles 'in') | MOVE: sub line "N checked in" (only when the door read gave one) |
| 9 | Money tile + quiet line (N:130-133) | EXTRA (GAP): one quiet line `label value` + the model's quiet text; never removed |
| 10 | Money read error + Try again (N:138-140) | KEEP: alert line + retry button (44px) |
| 11 | Refund blocks per recently cancelled night (N:142, NR) | KEEP: rendered as today inside the look |
| 12 | Guest list `R4GuestList` (N:144, GL) | KEEP: rendered inline as today; a "Guest list" row scrolls to it |
| 13 | Raffle row `RaffleRow` with its own disabled reasons (N:146-150) | KEEP: row as today; on the tonight face it is listed under the big button |
| 14 | Tickets row (N:153, flag organiserTicketing) | EXTRA (GAP): row |
| 15 | Edit this night row (N:154) | KEEP: row, sub line kept |
| 16 | Description and pictures row (N:155) | EXTRA (GAP): row |
| 17 | All dates row (N:156) | EXTRA (GAP): row |
| 18 | More settings row (N:157) | EXTRA (GAP): row |
| 19 | Share this night button + disabled reason + "Link copied" (N:160-164) | MOVE: the ONE big button on an upcoming night (same handler, same reason line); a row on the tonight face |
| 20 | Cancel this night button + disabled reason (N:166-169, M cancel) | MOVE: danger row; disabled with `m.cancel.why` |
| 21 | Cancel sheet (N:171-179, CS) | MOVE: `R4CancelSheetV2`: "Cancel {name}?", day line, tickets line when the door read has a number, Why? chips, big "Keep the night", danger "Cancel the night"; same `useCancelSend`, same `SendOnce`, same Done and removed route |
| 22 | Kept-draft return (N:52-58) | KEEP (hooks untouched, runs before the switch) |
| 23 | Toast node (N:180) | KEEP |
| 24 | Door scanner (not on this page today; Home v2 has it) | NEW face (mockup 10): big "Open door scanner" -> `P3_PATHS.eventDoor`, only when the night is today and the door read is ok |
| 25 | Cancelled / draft / past / no night faces (M cancel, pill, nightOn) | KEEP: no big number or Share when there is no live night; line says why |

GAPs (works today, mockup does not draw it, all kept): money tile, going block, refund blocks, All dates, More settings, Description and pictures, Tickets row, repeat line, status pill, kept-draft return, share-disabled reason, cancel-disabled reason.

Review fixes (PR #2699, brief v2), one line each, coverage count unchanged:
- F1 Share row now also on the no-night face (cancelled next night / draft), disabled with the same `shareWhy` line (row 19).
- F2 "We could not read ticket sales" line shows only when the door read errored (`doorError` from `R4Night`); nothing while pending (row 7).
- F3 `r4NightFlag.test.tsx` renders `R4Night` flag OFF (old DOM) and ON (V2, date, sold, checked in), plus no-night Share.
- F4 `r4CancelSheetV2.test.tsx`: sold line singular/plural/none, Keep the night, reason gate, go sent once (row 21).
- F5 tests: no-share-as-big-button asserted; tap targets cover share row, guests row, tickets row.
- F6 `toast.show(d)` typed with `Done` from StatusSheet, no `as never`.
- F8 cancel sheet copy checked: no refund or message promise (test asserts it).

Coverage: 25 rows; 25 kept, moved or extra, 0 dropped.
Not verified: real-data shapes (orchestrator walks); admin app not in this clone.
