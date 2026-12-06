# Festival headliners, Website slice 3 of 3: organiser picker

Size: 5 files, 400 lines
Model: opus

This repo owns no migrations: write none. Never run `gh api`; read this brief with
`git fetch origin brief/headliners-web-organiser && git show FETCH_HEAD:docs/briefs/headliners-web-organiser.md`.

## Files (exactly these)
- new `src/modules/organiser/p3/screens/HeadlinersScreen.tsx`
- `src/modules/organiser/p3/shell/P3Routes.tsx`: route `events/:seriesId/headliners` beside `events/:seriesId/details`,
  same wrapper (`lazyScreen(..., 'tab', toEvent)`), mounted only when `flags.festivalHeadliners`.
- `src/modules/organiser/p3/r4/R4Night.tsx` and `r4/R4NightV2.tsx`: a row "Headliners" above "Description and pictures",
  only when the flag is on and `ws.series.format === 'festival'`. V2 is live in prod; pass a prop. Link
  `${P3_PATHS.event(id)}/headliners` (do not edit paths.ts).
- one new vitest file

## Screen
- Wrap in `WorkspaceGate`. Not a festival: say so with a back link.
- Model: `@/modules/organiser/events/festivalHeadliners` (load, save, add, remove, reorder, MAX_HEADLINERS = 6).
  Save sends EVERY loaded row (full replace). Never save before the load succeeded.
- Add: three buttons, teacher / DJ / performer, each opening `p3/v2/PeoplePickerScreen` with role
  `teaching` / `djing` / `performing`, stored as `teacher` / `dj` / `performer`. `onIds` = current headliner ids.
  Picker row `id` is the `person_id`.
- List: photo or initials, name, role, up/down buttons (44px) to reorder, Remove. Drag is optional; up/down is required.
- At 6: add buttons disabled with the reason written beside them.
- Empty: "No headliners yet" and what dancers see meanwhile (the festival's teachers from the programme).
- Save only on Save. Untouched = Save disabled, no call. Pending = disabled, no double send.
- Save error: keep picks, order and show a plain message with retry. Server errors to word: `permission_denied: this
  event has ended`, `invalid_payload: at most 6 headliners`.
- Ended (`lifecycle_status === 'ended'`): read-only with the reason (the RPC refuses organisers).
- Leaving with unsaved changes (Back link and `beforeunload`) asks first.
- Load error and loading states.

## Design spec
Match the organiser area: plain white, light only, one job, one big button (Save). Reuse existing `r4-*` / `p3-*`
classes (`r4-card r4-list`, `r4-row`, `r4-btn`, `r4-btn-line`, `r4-note`, `r4-err`, `r4-back`). Explicit px sizes:
body 16px, secondary 14px, tap targets min 44px. HTML entities in JSX.

## Tests
Load and render order; add per role; cap 6; reorder + remove then save payload is exactly
`{person_id, role, is_headliner}` for every row; untouched sends nothing; error keeps picks; ended read-only; row on
R4NightV2 only for festival with flag on.
