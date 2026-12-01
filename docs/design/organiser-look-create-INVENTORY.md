# Organiser look, group 3 (New event): inventory (part A)

Source of truth: `src/modules/organiser/p3/new/CreateFlow.tsx` (CF), `model.ts`, `useCreateSave.ts`, `sheets.tsx`, `SessionsSheetLook.tsx`, `FlyerStart.tsx`. Flag `organiserLookCreate` OFF = all of this exactly as today. Admin app and public page were NOT read (cloud worker has this repo only): see Not verified.

Legend: KEEP = same control, same place in the new shell; MOVE = now on another step; RESTYLE-B = kept as today's row inside the shell, part B restyles.

| # | Today (file:line) | New look (CreateStepsV2) |
|---|---|---|
| 1 | Kind tiles, 9 kinds, deferred ones disabled with "Coming soon" (CF 78-87, model KINDS 43-53) | MOVE step 1: 3 tiles (One date, Weekly, "Festival or workshop" = workshop) + "More kinds" row (monthly, class_party, other_dates, and course/festival/online disabled with their reason) |
| 2 | Start from a flyer (CF 88-93, FlyerStart) | KEEP step 1, quiet button |
| 3 | Kind change keeps draft for same kind, forgets other (CF 66-71) | KEEP (same logic in parts `pick`) |
| 4 | Page pick with 2+ pages, `?o=` (CF 102-119, 612-619) | KEEP unchanged between step 1 and 2 (PageStep) |
| 5 | Loading / home error / no page / blocked page cards (CF 584-631) | KEEP unchanged |
| 6 | Name, max 120, problem line (CF 375-379) | MOVE step 2 |
| 7 | When: first date, or dates list + add + remove (CF 383-409) | MOVE step 2 |
| 8 | Repeats row + RepeatSheetNew (CF 411, 547) | MOVE step 2 |
| 9 | Sessions row + SessionsSheet, flyer ticks (CF 416-431, 548-549) | MOVE step 2 (CREATE_LOOK on, as production: SessionsSheetLook with people picker and teacher prefill; off: SessionsSheet; "Party, no times yet" label kept) |
| 10 | Where row + VenueSheet (search, skip, add venue) (CF 432-436, 546) | MOVE step 2 |
| 11 | Cover photo add / change / remove, type check, error (CF 276-289, 524-534) | MOVE step 2 |
| 12 | Price row + PriceSheet (prices, payments, ticket link, places, Stripe connect) (CF 437-441, 551-552) | MOVE step 3 (Stripe nudge in the sheet, as production) |
| 13 | Raffle switch (CF 442-456) | MOVE step 3 |
| 14 | Description row + DescriptionSheet (CF 457-459, 550) | MOVE step 3 |
| 15 | "Check this" marks and flyer notes / venue said (CF 328-359) | KEEP |
| 16 | Save draft / Go live, disabled with reason lines (CF 539-544) | MOVE step 4: "Go live" big, "Save as draft" quiet, reasons above; same test ids |
| 17 | Failed save card, scroll and focus, input kept (CF 343-350) | KEEP above every step |
| 18 | partial: Try again / Open the draft / Discard it; discardFailed (CF 292-311) | KEEP |
| 19 | details screen (profile questions left) (CF 312-324) | KEEP |
| 20 | Onboarding gate sheet on refusal (useCreateSave, shared gate) | KEEP (inside the hook) |
| 21 | Cancel + leave sheet (save as draft and leave / leave without saving) (CF 232-237, 560-568) | KEEP as top-bar Cancel; with CREATE_LOOK on, the leave guard applies only on leaving the flow: step 1 Back, Cancel (every step) and the phone back on step 1 open the leave sheet when something is typed or a cover is picked; on steps 2-4 Back (button and phone) just goes to the previous step, no sheet, typed input kept; a tab close asks the browser |
| 22 | Draft kept in sessionStorage; landed draft reopens its event page via LANDED_PARAM (CF 123-143, 195-198, 274) | KEEP (same `bootDraft`) |
| 23 | Untouched save sends no command (useCreateSave, isUntouched) | KEEP: nothing is sent before step 4 buttons, which stay off when untouched |
| 24 | CREATE_LOOK env look (VITE_ENABLE_ORGANISER_CREATE_LOOK): teacher prefill, leave guard, stripe nudge (CF 223-266) | KEEP: CREATE_LOOK is ON in production (plans/FLAG-LOG.md). Teacher people picker + prefill, Stripe nudge v2, leave guard, scroll lock behind a sheet and step 1 note `COPY.kindNote` are all carried in CreateStepsV2 |

GAPs (drawn today, not in the mockup, all kept): repeat rules, sessions and teachers, prices, payments, ticket link, description, cover photo, raffle, venue search, Start from a flyer, 2-page pick. No GAP is left: row 24 is now carried.

Coverage: 24 rows; 24 kept or moved, 0 GAPs.

Fix list (review of #2696): teachers picker + prefill (rows 9, 24); Stripe nudge (rows 12, 24); leave guard on Back/Cancel/phone back/tab close (rows 21, 24); scroll lock behind an open sheet; "Party, no times yet" label; step 1 kind note; `&hellip;` and `\u2013` escapes (no raw punctuation).
Not verified: admin app create and the public event page (not in this clone); real-data shapes (orchestrator walks).

## Part B: steps 2 and 3 in the new look

Source: `CreateStepsV2.tsx` (CS), `CreateFlow.tsx`, `sheets.tsx`, `model.ts`. Admin app create and public event page NOT read (not in this clone). Line numbers are the pre-change CS lines of part A.

| # | Control (today, CS line) | Part B |
|---|---|---|
| B1 | Name, max 120, problem line, Check this mark (272-276) | kept, restyled: step 2 Field "Name", first |
| B2 | Single date input `p3-new-first`, whenLine, Starts/Date label (302-307) | kept, restyled: Field "Date" (label "Starts" when repeating), second |
| B3 | Dates list, add, remove, empty state (283-300) | kept, restyled: same position, same behaviour |
| B4 | Sessions row, "Party, no times yet", SessionsSheet(Look) (312) | kept, restyled: row titled "Doors", third |
| B5 | Flyer session ticks (314-324) | kept, restyled: under Doors |
| B6 | Venue row + VenueSheet, "Flyer says" note (279-281) | kept, restyled: row titled "Place", fourth |
| B7 | Repeats row + RepeatSheetNew (310) | kept, restyled: extra row below Place, repeating kinds only |
| B8 | Cover photo add, change, remove, error, note (327-337) | kept, restyled: extra block at the end of step 2 |
| B9 | Step 2 problem lines (when, sessions) | kept, restyled |
| B10 | Price row + PriceSheet (343-345) | kept, restyled: extra row on step 3; tile "Paid tickets" opens the same sheet (Stripe nudge, payouts gate unchanged) |
| B11 | Free pay choice in PriceSheet | kept: tile "Free, with a list" does the same `togglePay(.., 'free')` |
| B12 | Ticket link (inside PriceSheet) | kept in the sheet; new extra row "Ticket link" shows it and opens the sheet |
| B13 | Description row + DescriptionSheet (346) | kept, restyled: extra row |
| B14 | Raffle switch (348-359) | kept, restyled card, same switch and testids |
| B15 | Next, disabled with reason (378-382) | kept; Next on step 3 changes nothing (r1 F1: no auto-Free; with empty pay neither tile is selected, Go live still asks how dancers pay) |

GAP: the mockup draws a "Places" field. There is no places value in the draft, the price model or the save (quantity is admin-only, `seriesExtras.ts:34`), so the field is shown disabled with the reason "Places are set by the team for now". It sends nothing.

Coverage: 15 rows; 15 kept, 0 dropped, 1 GAP (Places, disabled with reason).

r1 fixes (Part B): F1 auto-Free removed, Free tile selected only when pay includes free, typed prices still sent; F2 Ticket link row (`p3-steps-row-ticket`) shown only when pay includes ticket_link, so its sheet always has the field; F3 en dash as escape. Coverage after fixes: 15 rows; 15 kept, 0 dropped, 1 GAP (Places, disabled with reason).
