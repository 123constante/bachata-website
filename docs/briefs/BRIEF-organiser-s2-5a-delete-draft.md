# BRIEF S2.5a (Website): owner-only "Delete" on My events Draft rows, behind switch `organiserDraftV2` (OFF)

Branch: claude/organiser-s2-5a-delete-draft (new branch from main). Model: opus. Kind: ui (saves + delete: deep review). Switch in code: `flags.organiserDraftV2` (`src/lib/featureFlags.ts:141`), same switch as S2.2/S2.3. This is PR 1 of 2 (owner picked "Smaller" after /critique 2026-12-10). PR 2 (S2.5b) is the Home Drafts box and is NOT in this brief. Check first: `git log origin/main --oneline -8` names S2.2, S2.2b and S2.3, else STOP.

Size: 5 files, 350 lines.

## Why
An organiser with a draft cannot remove it from My events today. The only "Delete draft" button is `NightSheet` in `src/modules/organiser/p3/events/EventsView.tsx:143` and nothing imports it (dead). S1.5 added and applied the RPC `organiser_delete_draft_v1(p_series_id uuid)` (admin repo). It is OWNER ONLY, DRAFT ONLY and ARCHIVES (an admin can restore); it does not hard delete. `git grep organiser_delete_draft_v1 origin/main -- src` returns nothing: no client call exists yet.

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for:
(a) how My events builds a Draft row: `r4EventRowOf` (`src/modules/organiser/p3/r4/r4EventsModel.ts` about line 44) and `R4EventsV2.tsx`; every field a row has;
(b) the per-SERIES owner fact. The RPC allows only the series owner, so the screen must use the row's own owner fact, not the page role. Find where it can come from (`p3/data/home.ts` `P3Row`, `useOrganiserChoice`, the `organiser_home_v1` result shape). `home.ts` has no owner or role field today. If the owner fact is NOT in the data the screen already gets: do NOT guess. Show no Delete button for any row (safe default), say so in the first line of the PR body, and list it as GAP 1 for the owner. Never show Delete from the PAGE role alone;
(c) the confirm-and-remove pattern to copy: `StatusSheet.tsx` about line 195 (`removeCommand`), and how it invalidates the home query;
(d) how other code calls an RPC and maps its `P0001` errors (find one existing example and reuse its helper);
(e) read-only shape survey (Supabase connector, SELECT, counts only, no personal data), pasted under `## Verified on real data`: drafts per login (0, 1, 2+, max); drafts with a blank name; dateless drafts; logins whose only series are drafts; `pending_review` and `rejected` counts (these are NOT drafts: no Delete);
(f) the 100-row API cap: does My events cut the list; what a login over the cap sees.
End with `covered N of M, GAP K` and list each GAP.

## Screen (switch ON). Words are exact. CSS values are pasted from the owner-approved mockup (night-timeline.html, "Draft today"): use them as px, never rem.
On a My events row whose state is Draft AND the row's series owner fact is true, show a Delete button on the row's right:
- Delete button: flex none, min-height 44px (use 48px if the row allows; tap target must be at least 44px), padding 0 14px, border-radius 12px, border 2px solid #b3261e, background none, colour #b3261e, font-weight 700, text "Delete". `aria-label` = "Delete draft <name>". Set font-weight LAST (a `font: inherit` after it resets the weight; assert it in a test).
- Row stays as today: tapping the name opens the editor. Delete is a separate button, never inside the open button.
- Tap Delete opens a bottom sheet titled "Delete this draft?". Body line (font-size 15px, colour #1d0a03): "<name> will be removed from your events." Blank name: "This draft will be removed from your events." Main button "Delete": display block, width 100%, min-height 52px, background #b3261e, colour #fff, border-radius 14px, text-align center, font-weight 700, margin-top 12px. Second button "Keep": display block, width 100%, min-height 48px, border 1.5px solid #e8e2dc, border-radius 14px, text-align center, font-weight 600, margin-top 10px.
- While the call runs: Delete button disabled (double tap sends ONE call).
- Success: sheet closes, the row is gone, a line "Draft deleted." (font-size 14px, colour #17713a, font-weight 600) shows above the list, and it is still gone after reload. Last draft deleted: the normal empty state returns.
- Failure: the sheet stays, the body line turns red (#b3261e) and says exactly "Could not delete. Your event is still there. Try again." The main button now reads "Try again". Keep still closes. Nothing typed anywhere is lost.
- Error map: `not_a_draft` -> "This event is no longer a draft." and the list refreshes; `permission_denied` -> "Only the owner can delete a draft." and the list refreshes; `series_not_found` -> list refreshes, line "That event is already gone."; `not_signed_in` -> the existing signed-out path; anything else (timeout, 40P01, offline) -> the failure words above.
- Not the owner (manager, contributor, interim manager) or owner fact unknown: NO Delete button and a small note under the Draft row group: "Only the owner can delete a draft." (13px, colour #6b5f57). Never a button that can only fail.
- `pending_review`, `rejected`, live, paused, ended rows: never a Delete button.
Words say "delete" and "removed", never "archived". Say "event", never "series". Do NOT promise the owner can get it back.

## Files (max 5)
1. `src/modules/organiser/p3/data/deleteDraft.ts` (new): the RPC call + error map + invalidate of the home query. One function, no UI.
2. `src/modules/organiser/p3/r4/DeleteDraftSheet.tsx` (new): the confirm sheet and its states (confirm, running, failed).
3. `src/modules/organiser/p3/r4/R4EventsV2.tsx`: smallest wiring only (button on Draft rows when flag ON and owner fact true; the note). Do not reformat existing code.
4. `src/modules/organiser/p3/r4/r4EventsModel.ts`: ONLY if the owner fact must be carried onto the row (add one field, old fields unchanged).
5. `src/modules/organiser/p3/r4/__tests__/deleteDraft.matrix.test.tsx` (new): table-driven (below).
If more than 5 files or 400 lines: STOP, deliver files 1-2 and the wiring only, and say so in the first line of the PR body. Delete the dead `NightSheet` delete button ONLY if a grep shows no importer and it fits in the budget; otherwise leave it and say so.

## Rules
Switch OFF at merge. Switch OFF is byte-identical to main (My events lists server drafts as today, no Delete). ASCII only in JSX; entities for punctuation (`&rsquo;`, `&hellip;`). No new dependency, no admin/DB change. Do not touch the density-excluded calendar files. Do NOT remove or change the sales-off card or the unsaved-back sheet (owner decision 2026-12-10: they stay). Typed input is never lost on any error. `dashboard-look.md` rules win here: one job per screen, plain white, light only.

## Matrix test (every row)
rows: draft owner / draft non-owner / draft owner-unknown / pending_review / rejected / live / paused / ended x draft with name / blank name / 60-character name with no spaces (wraps) x list of 1 / 3 / 101 x switch OFF / ON. Assert: button present only for draft + owner + ON; exact words of the sheet, the success line and each error; one tap = one RPC call; double tap = one call; each error code maps to its exact words; list refreshes on `not_a_draft`, `permission_denied`, `series_not_found`; failure keeps the row; delete last draft shows the empty state; switch OFF renders exactly what main renders; Keep closes without a call. Run the new tests against code without the change first and show they fail.

## Failure list (test each, name each test in the PR body)
Offline delete; delete twice quickly; two phones delete the same draft; draft put live between list and delete; owner removed from the series mid-session; RPC 40P01 or timeout; home query fails or loads slowly after delete; delete the last draft; switch OFF mid-session; reload while the sheet is open; owner fact missing (no button, note shown).

## Done
`npx tsc --noEmit -p .` 0 new errors; `npm run test:unit -- src/modules/organiser/p3` green; `npm run lint` chain links green (eslint tail is informational). PR body filled in place: `## Verified`, `## Not verified`, `## Inventory`, `## Verified on real data`, `## Phone QA`, no "TO FILL". Say plainly what you could not walk at 390x844 (also 360 and 430: no horizontal scroll, tap targets at least 44px).
