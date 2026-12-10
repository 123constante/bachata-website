# BRIEF S2.2b (Website): fix the two switch-on blockers found in the S2.2 review (switch organiserDraftV2 stays OFF)

Branch: claude/organiser-s2-2b-draft-fixes (new branch from main, S2.2 = website#2963 is merged). Model: opus. Kind: ui (saves: deep review).

Size: 4 files, 300 lines

## Why
Deep review `docs/review/2963-r1.md` (branch claude/review-2963-r1) found two bugs that only appear with the switch ON. Read its sections B1 and B2 first, with file:line.
- B1: `src/modules/organiser/p3/new/useCreateSave.ts` ~line 142 sends `null` for every key the early create carried and the form has since emptied. The server refuses a JSON null for `default_passes` (prod `apply_aggregate_write_p5`), so Save then fails every time. Fix: when `default_passes` is emptied send `[]`, not null. Keep null for `default_venue_id`, `default_city_id`, `default_start_date`, `default_ticket_url`, `default_description`, `payment_methods` (the review says the server accepts null for those; re-read its list and keep exactly what it confirmed, check every other key the early create can carry and say how you verified each).
- B2: `src/modules/organiser/p3/new/CreateFlow.tsx` ~lines 141-143 (`bootDraft`): after the early create lands, storage holds `created: true` and the URL holds `?sid=`; a reload then drops the stored draft and opens the event page with only the name on the server. Fix: on boot with `created` and a matching `sid`, KEEP the stored draft, stay on the form, and sync the fields typed since (the existing upsert-after-early-create path, `fieldsSent`, same idempotency keys). Also sync fields on a debounced change (about 800 ms) once the early create has landed, so a discarded tab loses at most the last moment. Switch OFF: byte-identical behaviour to main.

## Inventory first (before any code)
`INVENTORY.md` in the scratchpad (not committed); paste the table into the PR body under `## Inventory`. Cite file:line for: every key `createPayload` can carry and, for each, what the server does with null / empty / absent (read prod function bodies read-only is NOT available to you: use the review doc's findings and the admin repo only if present; mark anything unverified); every reader of `created`, `?sid=` and `LANDED_PARAM`; the boot path `bootDraft` and the leave guard. End with `covered N of M, GAP K`.

## Files (max 4)
1. `useCreateSave.ts`: B1 (emptied-field encoding table, one place) and the debounced field sync for B2.
2. `CreateFlow.tsx`: B2 boot keeps the stored draft when `created` and `sid` match, shows the form, then syncs.
3. `__tests__/serverDraft.fixes.test.tsx` (new): one test per emptied key (null vs [] vs omitted, asserting the exact envelope sent); reload after early create keeps typed fields and sends them once; reload with a `sid` that does not match opens the event page as before; switch OFF unchanged; refused sync keeps typed text and shows the existing message.
4. `docs/handover/2026-12-10-organiser-s2-2b-draft-fixes.md`: what changed, what was not verified.
If more than 4 files or 300 lines: STOP, deliver B1 only, and say so in the first line of the PR body.

## Rules
Switch OFF at merge. ASCII only in JSX. No new dependency, no admin/DB change, no new styling. Typed input never lost on any refusal. Do not touch the density-excluded calendar files.

## Failure list (test each, name each test in the PR body)
Emptied each carried key then Save; Free ticked after prices; reload mid-typing after create; reload after the sync landed (no second send); two tabs; offline during sync (text kept, retry); version clash during sync; sync while Save is pressed (one wins, no double write).

## Done
`npx tsc --noEmit -p .` 0 new errors; `npm run test:unit -- src/modules/organiser/p3/new` green; PR body filled in place with `## Verified`, `## Not verified`, `## Inventory`, `## Verified on real data`, `## Phone QA` and no "TO FILL". Say plainly what you could not walk at 390x844.
