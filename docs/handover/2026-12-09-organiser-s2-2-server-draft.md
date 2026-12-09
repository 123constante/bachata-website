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

## Left / next
- PR not opened by this worker (no gh in this session: plain git only). PR body draft below.
- Browser walk at 390x844 with the switch ON: not done.
- Shape survey done as counts only (below).

## PR body draft
See the PR body section in the final report of the worker session; labels per the repo template.
