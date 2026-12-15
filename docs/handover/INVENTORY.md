# INVENTORY match-selling fix-f (guest list main sheet, raffle scrim)

| Element | Where | Fix |
|---|---|---|
| Sheet class (main V2Sheet only) | GuestSelling.tsx:176 | `pm-sheet tk-sheet gs-sheet` |
| Scrim | people.css:23 (reaches once class added); tickets-sheet.css gs rule | rgba(20,8,0,.45) |
| Title | people.css:26 | weight 700 (explicit) |
| Switch row / `.sw` | v2.css:248-253, look.css:62 | 600, 48x28, green, knob 22px, translate 20px |
| Tiles | nightHub.css:9-14 | margin-top 8, height 89.6, 800 / 700 |
| Done `.btn.pri` | people.css:36, look.css:39 | dark brown, 700, 52px, margin-top 0 |
| Raffle scrim | RaffleSheet.tsx:78, Sheet.tsx:31, p3.css:176 | `:has(> .p3-sheet-match)` rule in p3.css |

GAPs: title 6.5px lower: not applied (pm-sheet already re-lays the head; needs a live measure). Coverage: 6 of 7 rows.
| Tiles margin (f2) | tickets-sheet.css:25 | margin-top -2 (grid gap 10 + -2 = 8 total) |
