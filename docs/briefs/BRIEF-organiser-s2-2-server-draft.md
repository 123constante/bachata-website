# BRIEF S2.2 (Website): a new event is a server draft from the first name, behind switch `organiserDraftV2` (OFF)

Branch: claude/organiser-s2-2-server-draft. Model: opus. Kind: ui (saves: deep review). Switch name in code: `organiserDraftV2` (the plan calls it organiserRebuildDraft; same switch, S2+S4 together).

Size: 5 files, 400 lines

## Why
Today the create screen keeps the draft in browser storage (`DRAFT_STORE_KEY`, `src/modules/organiser/p3/new/CreateFlow.tsx:124-143,198`) and writes a server row only on Save. New rule (owner-approved plan, docs: plans/FEATURE-organiser-rebuild.md rows "New event", cases E and K): the server row is made as soon as the person has typed a name and chosen the organiser page, so nothing typed is ever lost and the draft shows on Home / My events (later slices S2.5). Quota is already enforced by the server: `series_command_p5` create / `series.upsert` refuses at 25 open events incl drafts and 20 creates a day. This slice only handles that refusal well.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (NOT committed; paste the table into the PR body under `## Inventory`). Cite file:line for each: (a) every place the create flow reads/writes `DRAFT_STORE_KEY` and sessionStorage (CreateFlow.tsx, useCreateSave.ts `rememberCreated`, `forgetStoredDraft`, `LANDED_PARAM`); (b) the `create` step in `model.ts savePlan` (~line 380) and `useCreateSave.ts` lines ~137-200 (idempotency keys, `done`, `landed()`); (c) READ ONLY in `C:/dev/bachata-admin-11april` (grep `series_command_p5`, `series.upsert`, quota, `too_many`): the exact error code/message the server returns for 25 open and for 20 a day, and for page not live / no name; (d) `commandErrorMessage` / `selfServeErrors.ts` mapping of those codes; (e) the states-kit (src/modules/organiser/ui/StateKit.tsx, merged in website#2962) names you may use. End with a coverage count `covered N of M, GAP K`. A GAP you cannot resolve: stop and write it as the first line of the PR body instead of guessing.

## Files (max 5)
1. `src/lib/featureFlags.ts`: add `organiserDraftV2: import.meta.env.VITE_ENABLE_ORGANISER_DRAFT_V2 === 'true'` next to the others, default OFF.
2. `src/modules/organiser/p3/new/serverDraft.ts` (new): pure model. `shouldCreateNow(draft, organiser, flagOn)` true only when the flag is ON, the draft has a non-blank trimmed name, a chosen organiser page that is live, no `seriesId` yet, and the create has not landed. `quotaMessage(error)` returns `{ kind:'open'|'daily'|'other', text, showDeleteLink }` from the REAL server codes found in inventory (c). Copy exact: open: `You have 25 open events. Delete a draft to start a new one.` daily: `You have started 20 events today. Try again tomorrow or delete a draft.`; `showDeleteLink` true for open only, link text `Delete a draft`, goes to the My events list.
3. `src/modules/organiser/p3/new/useCreateSave.ts` and/or `CreateFlow.tsx`: with the flag ON call the existing create step as soon as `shouldCreateNow` becomes true (debounced about 800 ms after the last keystroke, once per draft, reusing the existing idempotency key so a retry replays), then keep saving later fields through the existing steps. With the flag OFF nothing changes: byte-identical behaviour and sessionStorage draft as today. Typed input is NEVER lost: on any refusal (quota, offline, version clash, page not live) the form keeps every typed character, shows the matching message (quota via `quotaMessage`; offline uses `NoSignalBanner` from the states kit, text "No signal. Your text is kept."), and offers Try again. No new dialogs, no alert().
4. `src/modules/organiser/p3/new/__tests__/serverDraft.matrix.test.ts` (new): table-driven `shouldCreateNow` (flag off/on x name blank/typed x page none/not live/live x seriesId present/absent x landed) and `quotaMessage` for each real code.
5. `src/modules/organiser/p3/new/__tests__/serverDraft.flagOff.test.tsx` (new, pattern: existing `flagOff.test.ts` files, grep): flag OFF = no create call before Save; flag ON = exactly one create after a name is typed; refused create keeps typed text; role test: owner and manager may create, contributor and interim manager never trigger a create (they see the existing refusal path, no new copy).
If this needs more than 5 files or 400 lines, STOP and split: deliver files 1, 2, 4 only and say so in the PR body.

## Rules
- Switch OFF at merge. "Off again" case: a draft made while ON still opens from its link with the switch OFF (test it).
- ASCII only in JSX; entities for punctuation. No new dependency. No change to admin repo or DB.
- Explicit px for any size; no new screens or styling in this slice (copy + behaviour only; the new start screen is S2.3).
- Do not touch the density-excluded calendar files.

## Failure list (test each, name each test in the PR body)
Create refused: quota open; quota daily; offline; page not live; version clash; reply lost then retry (idempotent, one row); name cleared after create (row kept, no second create); two quick edits (one create); tab closed after create (draft exists server side).

## Done
`npx tsc --noEmit -p .` 0 new errors; `npm run test:unit -- src/modules/organiser/p3/new` green; PR body filled in place (no "TO FILL" left; the bot template sections `## Verified on real data` and `## Phone QA` plus `## Verified`, `## Not verified`, `## Inventory`). Real-data shape survey is read-only counts of series by status per organiser page (prod-sql is not available to you: say Not verified for it and list the shapes the review should check).
