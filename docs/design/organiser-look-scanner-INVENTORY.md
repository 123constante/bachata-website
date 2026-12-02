# Door scanner new look: inventory (group 4, part B2)

Source: `src/modules/organiser/p3/door/DoorScreen.tsx` on main (699 lines). Flag: `organiserLookNight`.
Action: KEEP = same words/testid/behaviour in the new look; MOVE = same control, new place; DROP = none. GAP = works today, mockup does not draw it (kept as an extra row).

| # | State / control | Lines | testid | Action |
|---|---|---|---|---|
| 1 | Header: back link (event / site home for door seat), title "Night Door" | 250-270 | door-back, door-title | MOVE (V2 header) |
| 2 | Tabs Scan / Search | 271-276 | door-tab-scan, door-tab-list | KEEP |
| 3 | Signed-out card + Sign in again | 280-285 | door-signed-out | KEEP |
| 4 | Recheck note on Scan tab | 279 | door-recheck-note | KEEP |
| 5 | Counter (X of Y in, N to come) | 335-345 | door-count | MOVE: big number "came in" + "N still to come" |
| 6 | Scan: not allowed card (Check again, Back to events / site home) | 356, 441-451 | door-result, door-act-recheck, door-notallowed-back, door-recheck-note | KEEP |
| 7 | Scan: zero sold (No tickets sold yet, Go to the event page, seat variant) | 357, 514-530 | door-empty | KEEP |
| 8 | Camera help: ask (Start camera) | 399-404 | door-cam-help, door-cam-start | KEEP |
| 9 | Camera help: denied (steps, still-blocked line, in-app line, Try again) | 405-411 | door-cam-steps, door-cam-retry | KEEP |
| 10 | Camera help: type the code / open list link | 413 | door-cam-openlist | KEEP |
| 11 | Camera hero: video, finder, hint | 365-378 | door-camera | KEEP (hero) |
| 12 | Camera words (starting, none, failed, off) + retry | 370-375 | door-cam-words, door-cam-retry | KEEP |
| 13 | Checking card | 381 | door-checking | KEEP |
| 14 | Result card by kind (13 kinds): headline, sub, who, meta, detail, next-action buttons | 419-464 | door-result, door-headline, door-sub, door-who, door-detail, door-act-* | KEEP same words |
| 15 | Code box: label, input, Check / Check in, why-line | 476-512 | door-codebox, door-code-input, door-code-check, door-code-why | KEEP |
| 16 | Find by name (switch to list) | new | door-find-name | NEW (mockup) |
| 17 | List: loading + Back to scanning | 576-579 | door-list-loading | KEEP |
| 18 | List: error + Try again | 580-584 | door-list-error | KEEP |
| 19 | List: not allowed | 586-588 | door-result | KEEP |
| 20 | List: no night on now + Back to scanning | 589-593 | door-list-no-night | KEEP |
| 21 | List: empty (zero sold) | 594 | door-empty | KEEP |
| 22 | Offline banner | 551-555 | door-offline-banner | KEEP |
| 23 | Paused banner (too many wrong codes) | 556-560 | door-paused-banner | KEEP |
| 24 | List-origin result card | 561-563 | door-result | KEEP |
| 25 | Camera dead note + retry + code box on list | 564-572 | door-cam-dead, door-cam-retry | KEEP |
| 26 | Search input + label (with ticket count) | 658-659 | door-search | KEEP |
| 27 | List note (counts, A-Z, how to check in) | 660-662 | door-list-note | KEEP (GAP) |
| 28 | Busy line "Checking the last ticket" | 664 | door-row-why | KEEP (GAP) |
| 29 | Truncated line | 665 | door-truncated | KEEP |
| 30 | Rows: name, type, xN, In / Not in / Check in | 668-687 | door-row, door-row-status, door-row-checkin | KEEP (min 56px) |
| 31 | No match + hint + Clear search | 688-693 | door-no-match, door-no-match-next | KEEP |
| 32 | Undo bar: text, Undo / Try again / Undoing, OK | 314-333 | door-undo, door-undo-text, door-undo-btn, door-undo-close | KEEP |
| 33 | R4 toast | 303-308 | door-toast | not used in new look (flag r4 only; GAP, unchanged) |
| 34 | Seat-only mode (site-home links) | 71-72 | | KEEP |
| 35 | R4 look pieces (r4 prop, r4-door-*) | various | | unchanged when flag off; new look wins when flag on |

Coverage: 35 rows; KEEP/MOVE/NEW 34, 1 unchanged-only (row 33); DROP 0.
