# BRIEF S2.5b (Website): Home "Drafts" box with Delete on each row, behind switch `organiserDraftV2` (OFF)

Branch: claude/organiser-s2-5b-home-drafts-box (new branch from main). Model: opus. Kind: ui (saves + delete: deep review). Switch in code: `flags.organiserDraftV2` (`src/lib/featureFlags.ts:141`), same switch as S2.2/S2.3/S2.5a. This is PR 2 of 2 (owner picked "Smaller" after /critique 2026-12-10, look 1 "Delete on each" picked from the mockup `drafts-options`). Look-1 owner-approved.

## Do not start unless (check first)
`git log origin/main --oneline -12` shows S2.5a merged ("delete draft" from My events) AND these exist on main: `src/modules/organiser/p3/data/deleteDraft.ts` and `src/modules/organiser/p3/r4/DeleteDraftSheet.tsx`. If not: STOP and say so in one line. REUSE both as they are (same sheet, same error map, same words, same owner-fact source). Do not copy them, do not change their behaviour.

Size: 5 files, 350 lines.

## Why
Home V2 hides drafts that have no date (`r4HomeV2Model.ts:68`: `upcoming = nights.filter(date >= today)`; `R4HomeV2.tsx:35-39` builds `nights` only from dated nights). An organiser whose only series are dateless drafts sees "Add your first night" and cannot find or delete them. `organiser_home_v1` already returns non-archived series including drafts; the data is there, Home just never shows it.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed) BEFORE drawing or building: every field, state and option from the admin app (`bachata-admin-11april`, drafts and `organiser_home_v1`), the current Website (Home V2 and My events) and the public page (a draft is never shown there), file:line cited, GAPs listed. Paste the table into the PR body under `## Inventory`. Cover at least:
(a) where Home gets its series: `useP3Home`, `organiserOfSeries`, `c.rows` (`EventChoice`), `r4EventsModel.ts`. Which rows are `lifecycle === 'draft'`; do dateless drafts appear in `c.rows` at all? If not, what supplies them;
(b) the owner fact S2.5a used for "Delete" on My events. Use the SAME source here. If S2.5a found it missing (GAP 1 there), show NO Delete button here either and the note below; say so in the first line of the PR body;
(c) how the empty state ("Add your first night") is chosen (`r4HomeV2Of`, branch `!focus && !(clock==='after'&&last)`), so a login with only drafts shows the Drafts box AND the normal card;
(d) how My events does the Draft filter (`R4EventsV2.tsx`); can the Home link open it pre-filtered to Draft? If it cannot without more than 20 lines, link to plain My events and say so (GAP);
(e) read-only shape survey (Supabase connector, SELECT, counts only, no personal data), pasted under `## Verified on real data`: logins by number of drafts (0, 1, 2, 3, 4+, max); drafts with a blank name; dateless drafts; logins whose ONLY series are drafts; `pending_review` and `rejected` counts (NOT drafts, never in the box); logins where the 100-row cap applies;
(f) the 100-row API cap: what a login over the cap sees in the box.
End INVENTORY.md with a coverage count: `coverage: covered N of M, GAP K`, and list each GAP.

## Screen (switch ON). Words are exact. CSS values are pasted from the owner-approved mockup (`drafts-options` look 1, Home "Draft today" case): use them as px, never rem.
Show the box on Home ONLY when the login has at least one draft. Place: below the main card, above the upcoming nights list. The hero face is unchanged (a draft never becomes the hero). A login with only drafts: the normal "Add your first night" card still shows, the box sits below it.
- Label above the box: text "Drafts", `display:block; font-size:13px; color` the mute colour used by the Home kit (#6b5f57); margin 0 0 6px.
- Box: `border:1px solid #e8e2dc; border-radius:16px; overflow:hidden; margin-bottom:14px`.
- At most 3 rows, newest edited first (if "edited" time is not in the data, use series created order newest first and say so under GAP). Each row: `display:flex; align-items:center; gap:10px; min-height:60px; padding:6px 12px;` rows after the first get `border-top:1px solid #e8e2dc`.
- Row left (the open button): `flex:1; min-width:0; min-height:48px; border:0; background:none; padding:0; text-align:left; color:inherit`. Line 1 name (bold, `overflow-wrap:anywhere`); blank name shows "Untitled event". Line 2 (`font-size:14px`, mute colour): "Not live yet", plus " &middot; " and the date when the draft has one (e.g. "Not live yet &middot; Sat 12 Dec"). Tapping opens that draft's editor (same destination as tapping a draft in My events).
- Row right: the SAME Delete button S2.5a ships (flex none, min-height 44px, padding 0 14px, border-radius 12px, border 2px solid #b3261e, colour #b3261e, no background, font-weight 700, text "Delete", `aria-label` "Delete draft <name>"; font-weight set LAST). Tap opens the S2.5a `DeleteDraftSheet` unchanged. Delete is a separate button, never inside the open button.
- Not the owner of that series (manager, contributor, interim manager) or owner fact unknown: that row has NO Delete button, and one note under the box (once, not per row): "Only the owner can delete a draft." (13px, #6b5f57, margin -8px 0 14px). Never a button that can only fail.
- More than 3 drafts: below the box a full-width "See all drafts (N)" button (`display:block; width:100%; min-height:48px; border:1.5px solid #e8e2dc; border-radius:14px; text-align:center; font-weight:600`), going to My events (Draft filter if (d) allows).
- After a delete (success line, failure words, error map, list refresh): exactly what S2.5a does, same components. After the last draft is deleted the box disappears. The "Draft deleted." line shows above the box.
Words say "delete" and "removed", never "archived". Say "event", never "series". `pending_review` and `rejected` are NOT drafts: never in the box, never a Delete (they stay for S2.6).

## Files (max 5)
1. `src/modules/organiser/p3/r4/r4HomeV2Model.ts`: add a pure `draftsOf(...)` (or one new field on the model) that returns the drafts list (name, date or null, seriesId, owner fact), sorted, with the total N. Old fields unchanged. Do NOT change the `upcoming` filter.
2. `src/modules/organiser/p3/r4/DraftsBox.tsx` (new): the box, rows, note, "See all drafts (N)". Uses `DeleteDraftSheet` and `deleteDraft` from S2.5a.
3. `src/modules/organiser/p3/r4/R4HomeV2.tsx`: smallest wiring only (render `<DraftsBox/>` when flag ON and N >= 1). Do not reformat existing code.
4. `src/modules/organiser/p3/r4/__tests__/draftsBox.matrix.test.tsx` (new): table-driven (below).
5. one more file ONLY if (a) shows dateless drafts do not reach `c.rows` and a small change in the data layer is the smallest fix (say which in the PR body).
If more than 5 files or 400 lines: STOP, deliver files 1-3 and say so in the first line of the PR body.

## Rules
Switch OFF at merge. Switch OFF is byte-identical to main for Home (no box, nothing changed). ASCII only in JSX; entities for punctuation (`&rsquo;`, `&middot;`, `&hellip;`). No new dependency, no admin/DB change. Do not touch the density-excluded calendar files. Do NOT remove or change the sales-off card or the unsaved-back sheet (owner decision 2026-12-10: they stay). Typed input is never lost on any error. `dashboard-look.md` wins here: one job per screen, plain white, light only. Do not add a top button (mockup rule: the box sits on the existing Home, no new case button).

## Matrix test (every cell)
logins: 0 drafts / 1 / 2 / 3 / 4 / 101 series total x draft owner / non-owner / owner-unknown x names: normal / blank / 60 characters with no spaces (wraps) x dated / dateless x Home face: no series at all / only drafts / drafts + live nights / sales-off hero / after-night x switch OFF / ON. Assert: box only when ON and N >= 1; at most 3 rows; newest first; "Untitled event" for blank; line "Not live yet" with and without date; Delete only for owner rows; the note once when any row is non-owner; "See all drafts (N)" only when N > 3; `pending_review` and `rejected` never shown; a login with only drafts still shows the add card; tapping a row opens its editor; Delete opens the S2.5a sheet; delete the last draft removes the box; switch OFF renders exactly what main renders. Run the new tests against code without the change first and show they fail.

## Failure list (test each, name each test in the PR body)
Offline delete; delete twice quickly; two phones delete the same draft; draft put live between list and delete; owner removed from series mid-session; RPC 40P01 or timeout; home query fails or loads slowly after delete; delete the last draft (box gone, empty state right); switch OFF mid-session; reload while the sheet is open; owner fact missing (no button, note shown); a draft with a date in the past (still a draft, still shown, not in the upcoming list).

## Done
`npx tsc --noEmit -p .` 0 new errors; `npm run test:unit -- src/modules/organiser/p3` green; `npm run lint` chain links green (eslint tail is informational). PR body filled in place: `## Verified`, `## Not verified`, `## Inventory`, `## Verified on real data`, `## Phone QA`, no "TO FILL". Walk at 390x844, also 360 and 430: no horizontal scroll, tap targets at least 44px; say plainly what you could not walk.
