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
| 9 | Sessions row + SessionsSheet, flyer ticks (CF 416-431, 548-549) | MOVE step 2 (non-look SessionsSheet; people picker row off as today) |
| 10 | Where row + VenueSheet (search, skip, add venue) (CF 432-436, 546) | MOVE step 2 |
| 11 | Cover photo add / change / remove, type check, error (CF 276-289, 524-534) | MOVE step 2 |
| 12 | Price row + PriceSheet (prices, payments, ticket link, places, Stripe connect) (CF 437-441, 551-552) | MOVE step 3 |
| 13 | Raffle switch (CF 442-456) | MOVE step 3 |
| 14 | Description row + DescriptionSheet (CF 457-459, 550) | MOVE step 3 |
| 15 | "Check this" marks and flyer notes / venue said (CF 328-359) | KEEP |
| 16 | Save draft / Go live, disabled with reason lines (CF 539-544) | MOVE step 4: "Go live" big, "Save as draft" quiet, reasons above; same test ids |
| 17 | Failed save card, scroll and focus, input kept (CF 343-350) | KEEP above every step |
| 18 | partial: Try again / Open the draft / Discard it; discardFailed (CF 292-311) | KEEP |
| 19 | details screen (profile questions left) (CF 312-324) | KEEP |
| 20 | Onboarding gate sheet on refusal (useCreateSave, shared gate) | KEEP (inside the hook) |
| 21 | Cancel + leave sheet (save as draft and leave / leave without saving) (CF 232-237, 560-568) | KEEP as top-bar Cancel; Back is a link to the previous step |
| 22 | Draft kept in sessionStorage; landed draft reopens its event page via LANDED_PARAM (CF 123-143, 195-198, 274) | KEEP (same `bootDraft`) |
| 23 | Untouched save sends no command (useCreateSave, isUntouched) | KEEP: nothing is sent before step 4 buttons, which stay off when untouched |
| 24 | CREATE_LOOK env look (VITE_ENABLE_ORGANISER_CREATE_LOOK): teacher prefill, leave guard, stripe nudge (CF 223-266) | GAP: not carried; it is a separate experimental switch, default off. Flag OFF path keeps it. |

GAPs (drawn today, not in the mockup, all kept): repeat rules, sessions and teachers, prices, payments, ticket link, description, cover photo, raffle, venue search, Start from a flyer, 2-page pick. Only GAP not carried: row 24.

Coverage: 24 rows; 23 kept or moved, 1 GAP (row 24) documented.
Not verified: admin app create and the public event page (not in this clone); real-data shapes (orchestrator walks).
