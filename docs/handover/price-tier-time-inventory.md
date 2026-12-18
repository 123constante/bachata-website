# Inventory: early bird tier cards (price-tier-time, dt_489e4b5ed1f7)

Every field, state and option of the early bird tiers, by surface. Line numbers are
`origin/main` 9227a54 (before this PR) unless marked NEW.

## A. Website organiser editor (TicketSheetV2 + EarlyBirds; tickets3/TicketEditor reuses EarlyBirds)

| # | Item | Where (main) | Covered in this PR |
|---|------|--------------|--------------------|
| 1 | Bird shape `{ price, until }` | EarlyBirds.tsx:7 | yes: `{ price, until, time }` |
| 2 | until -> instant (next-day 00:00 London) | EarlyBirds.tsx:13 | kept untouched; NEW `birdToInstant` |
| 3 | instant -> until | EarlyBirds.tsx:14 | kept untouched; NEW `instantToBird` |
| 4 | formOfStored: base + steps -> main price + birds | EarlyBirds.tsx:20-27 | yes (time from stored minute) |
| 5 | wantedOf: free -> no steps | EarlyBirds.tsx:33 | yes (unchanged) |
| 6 | wantedOf: bad main price -> priceBad | EarlyBirds.tsx:35 | yes (unchanged) |
| 7 | wantedOf: more than MAX_STEPS (3) -> birdMax | EarlyBirds.tsx:38 | yes |
| 8 | wantedOf: bad price / no date -> birdBad | EarlyBirds.tsx:40 | yes |
| 9 | wantedOf: sort by date string | EarlyBirds.tsx:41 | yes: sort by INSTANT |
| 10 | Two tiers at the same moment | (none) | yes: birdSameTime |
| 11 | Warning: early price >= main (birdsLookWrong) | EarlyBirds.tsx:47-50, 72 | yes, per card, warning only |
| 12 | Price field (number, step 0.5) | EarlyBirds.tsx:60-62 | yes, with £ prefix |
| 13 | Until date field | EarlyBirds.tsx:64-66 | yes |
| 14 | Time field | (none) | yes, default 23:59 |
| 15 | Remove button (x) | EarlyBirds.tsx:67-68 | yes: red "Remove" text |
| 16 | Hint: one fixed price / then price | EarlyBirds.tsx:71 | yes: "One fixed price, £N..." ; ladder replaces "Then" |
| 17 | Add button, default price main-2 | EarlyBirds.tsx:73-74 | yes (adds time 23:59) |
| 18 | 3 is the most hint, add disabled | EarlyBirds.tsx:73,75 | yes |
| 19 | Recurring series hint (birdSameDate), hidden on one-off | EarlyBirds.tsx:76 | yes, now "date and time" |
| 20 | Disabled while saving | EarlyBirds.tsx:61,65,67,73 | yes |
| 21 | Free ticket drops tiers (`free ? null`) | TicketSheetV2.tsx:391 | yes (unchanged) |
| 22 | Count-based early bird hides date tiers (`earlyOn`) | TicketSheetV2.tsx:236-237,391 | yes (unchanged) |
| 23 | Sold ticket: started steps dropped, coming tiers only | TicketSheetV2.tsx:172-176 | yes (unchanged) |
| 24 | sameDay shortcut keeps old instant | TicketSheetV2.tsx:111-118 | REMOVED: same shown date+time keeps instant |
| 25 | Started step cannot move/remove -> birdLive | TicketSheetV2.tsx:120 | yes; NEW locked card + "Running now" tag |
| 26 | Untouched ticket sends nothing | TicketSheetV2.tsx:127 | yes |
| 27 | Server refusals for steps (stepReasonMessage: out_of_order, same_price, step_in_past, time_does_not_exist) | priceSteps.ts:91-108, TicketSheetV2.tsx:54 | yes (reused, already plain lines) |
| 28 | Draft keeps typed values (useTicketDraft) | TicketSheetV2.tsx:224-251 | yes; old drafts without time read as 23:59 |
| 29 | Ways-in guide new ticket early bird | useWaysInGuideSave.ts:48 | yes: instantToBird keeps the instant |
| 30 | Ways-in guide until -> instant | WaysInGuide.tsx:122 | untouched (whole day) |
| 31 | Ways-in summary last early day | WaysInSummary.tsx:65 | untouched (whole day) |
| 32 | Past moment check | (server only) | yes: card error + writeTicket refusal for new/moved steps |
| 33 | Clock-change gap minute | (server only) | yes: birdNoSuchTime |
| 34 | Saved-before hint | (none) | NOT built: see handover (indistinguishable from a new whole-day tier) |

## B. Public buyer page

| # | Item | Where | Covered |
|---|------|-------|---------|
| 35 | "Price rises on <date time>" line | src/modules/tickets/priceSteps.ts:98-104, TicketsBlock.tsx:356 | no change needed (already shows the time) |

## C. Admin app (bachata-admin-11april)

Not in this session's repository scope: not inventoried. Schema unchanged (no DB change in this PR).

Coverage: 33 of 35 items covered (34 saved-before hint not built; 35 needs no change). Admin app: not counted.
