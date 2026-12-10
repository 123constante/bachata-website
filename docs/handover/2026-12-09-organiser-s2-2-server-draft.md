# Handover: S2.2 server draft (organiserDraftV2, OFF)

Branch `claude/organiser-s2-2-server-draft`. Brief: `brief/organiser-s2-2-server-draft:docs/briefs/BRIEF-organiser-s2-2-server-draft.md`.

## Done
- `src/lib/featureFlags.ts`: `organiserDraftV2` (VITE_ENABLE_ORGANISER_DRAFT_V2, default OFF).
- `src/modules/organiser/p3/new/serverDraft.ts`: `shouldCreateNow`, `quotaMessage`, `isOffline` (reuses `isNetworkFailure`).
- `useCreateSave.ts`: `earlyCreate` (debounced 800 ms on the name, once per draft, same `create|<cmd>` idempotency key
  as Save's create step); lost reply reads the row back; refusal blocks auto-create until Try again. After an
  early create, Save first sends an upsert of the fields typed since (skipped when unchanged), then the usual steps.
- `CreateFlow.tsx`: passes the switch; one refusal block (NoSignalBanner offline, else quota/other text, Delete a
  draft link for the 25-open cap, Try again). No new styling.
- Tests: `serverDraft.matrix.test.ts` (66), `serverDraft.flagOff.test.tsx` (16, real CreateFlow).

## Inventory (see PR body table)
Server codes read on prod (read-only pg_get_functiondef, 2026-12-09) since the admin repo is not reachable here:
`_assert_organiser_series_quota_p5` caps 25 open / 20 per 24 h; `_cmd_series_upsert_p5` "needs a live organiser",
"name required". `seriesId` is minted in the browser (`blankCreate`), so the brief's "no seriesId yet" axis is the
same fact as `created !== true`.

## Review (one round, /code-review medium) and what changed
Fixed in-PR: Save with an empty plan after an early create now sends the fields first (a blocked draft stays on the
form); emptied fields the create carried are sent as null; a failed fields upsert names "the event" in Not saved yet;
the early create resolves the city like Save (same command, same key); offline no longer blocks the auto create (the
next name change retries); read-back path records what the create carried; a kind with no format never creates early.
Gaps left (follow-up slice, say so in the PR):
- Reload after the early create opens the event page (bootDraft, `?sid=`): fields typed after the name and before
  Save are not on the server. Needs a boot-time fields sync (S2.5).
- Leave without saving after the early create leaves the server draft (it shows in My events, counts toward 25).
- A photo picked before the name: Remove photo hides once `created` is set (CreateFlow/CreateStepsV2 `!d.created`).
- Server acceptance of `null` for an emptied default_* key on series.upsert is not checked against a live server.

## Left / next
- PR NOT opened by this worker (no gh in this session; plain git only). Open it from this branch with the body below.
- Browser walk at 390x844 with the switch ON: NOT done (context budget).
- Lint chain: 4 links red, all pre-existing on main (onboarding-write-doors, no-social-word, architecture 17, rpc-typing); none name a file here.

## PR body (paste as is)

GAP: none blocking. Inventory note: seriesId is minted in the browser (blankCreate), so "no seriesId yet" == created !== true.

## Inventory
| Item | Where | Status |
|---|---|---|
| DRAFT_STORE_KEY write/read | model.ts DRAFT_STORE_KEY + parseStoredDraft; CreateFlow.tsx storedDraft/bootDraft, sessionStorage effect; useCreateSave.ts forgetStoredDraft, rememberCreated | covered (unchanged with switch OFF) |
| LANDED_PARAM `sid` | useCreateSave.ts landed(); CreateFlow.tsx bootDraft | covered (early create reuses landed()) |
| create step | model.ts savePlan create; useCreateSave.ts run loop keyFor(`create|cmd`), done, landed() | covered (early create uses the same key scheme) |
| 25 open | prod `_assert_organiser_series_quota_p5`: `permission_denied: quota_exceeded: organiser already has N open series (cap 25)...` | covered (quotaMessage open) |
| 20 a day | same fn: `... created N series in the last 24 hours (cap 20); try again later` | covered (quotaMessage daily) |
| page not live / no name | prod `_cmd_series_upsert_p5`: `(create) needs a live organiser`, `invalid_payload: name required` | covered (commandErrorMessage rows) |
| error mapping | selfServeErrors.ts COMMAND_COPY, commandErrorMessage, isNetworkFailure | covered (reused) |
| states kit | ui/StateKit.tsx NoSignalBanner, StateBlock, SlowSignal, LoadingShapes | covered (NoSignalBanner) |
covered 8 of 8, GAP 0. (Admin repo not reachable from the cloud; codes read on prod via read-only pg_get_functiondef.)

## Verified
- Failure list tests (serverDraft.flagOff.test.tsx): quota open; quota daily; offline; page not live; version clash; reply lost (one row); offline Try again same key; name cleared after create; two quick edits; tab closed after create; off again; roles owner/manager/contributor/interim_manager; fields after early create.
- serverDraft.matrix.test.ts: shouldCreateNow full matrix and quotaMessage per real code.

## Not verified
- Browser walk with the switch ON; reload/leave gaps above; null for emptied fields on a live server.

## Verified on real data
- Shapes surveyed: prod read-only counts: series by status draft 15, live 78, paused 5, ended 27, archived 656; 53 organiser pages; open per page max 13, p95 7; drafts per page max 11; creates in last 24 h max 0; pages at 20+ open: 0 (no one near the 25 cap).
- Checks run: npm run test:unit -- src/modules/organiser/p3/new (19 files, 377 tests green); npm run typecheck 0 errors; check:mojibake clean; npm run lint (4 links red, all pre-existing, none in these files).
- NOT verified: a live create against prod (read-only connector); the switch ON on a preview.

## Phone QA
- Sizes checked: 390x844 not walked in this session (switch OFF at merge; no visual change with the switch OFF).
- Walked: none; the switch-OFF path is byte-identical and covered by the existing flow.render tests.
- Not verified: the refusal block and No signal banner at 390x844 with the switch ON.
