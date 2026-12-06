# Organiser: "Edit this night" loop on festivals/courses, plus headliners picker nits

Size: 5 files, about 150 lines
Model: sonnet

Branch `claude/headliners-web-p348` from `main`, one PR. Write no migrations. Never run `gh api`.
Paths are under `src/modules/organiser/p3/`. No new look: reuse existing classes and styles.
Design: owner-approved mockup F (https://claude.ai/artifact/R3udxiMCD5XfPrmMHLntWL); the picker screen as merged in
PR #2916. Only the states below change.

## Inventory first (small, fix-only)
Before changing code, write an INVENTORY.md section in your handover: each state below with `file:line` and any GAP,
then a coverage count. States: `/events/:id/edit` with editor v2 on and off x weekly, one-off, festival, course,
festival's series; headliners screen: loading, offline on open, load error, unsaved picks + reconnect, unsaved picks +
browser Back with the people picker open, add buttons enabled/disabled.

## Fix 1: loop (P348, routing)
With `flags.organiserEditorV2` on, `shell/P3Routes.tsx` sends `events/:seriesId/edit` to `ToEditor`, which redirects to
the event page. For non-v2 formats (festival, course, a festival's series) the event page is `R4Night`, whose
"Edit this night" row links back to `/edit`. The person can never edit.
- `v2/EditorGate.tsx`: add an optional prop `editor?: ReactNode`, rendered instead of `<EditorV2>` for v2 formats.
- `/edit` with v2 on: the gate with `editor={<ToEditor />}` and `fallback={<R4EditNight />}`, in the same `lazyScreen`
  frame and back target as the v2-off route. Weekly and one-off keep redirecting as today. v2 off: unchanged.
- Test in `v2/__tests__/editorGate.test.tsx`: festival and course at `/edit` show the edit screen, no redirect;
  weekly redirects. Run it against the unfixed code first (must fail).

## Fix 2: `screens/HeadlinersScreen.tsx`
1. A disabled add button (`+ performer`, or all three when full) must look disabled: grey text `#9CA3AF`, not orange.
2. The headliners read gets `refetchOnReconnect: false` (a failed re-read must not hide unsaved picks).
3. With unsaved picks and the people picker open, browser Back must not open the leave sheet behind the picker:
   close the picker first (or keep the sheet on top), picks kept.
4. Opened while offline, the screen must not sit on "Loading the headliners" for ever: when the query is paused, show
   the existing load-error card ("Check your connection") with its Try again button.
Tests for 2 to 4 in `screens/__tests__/headlinersScreen.test.tsx`; see them fail first.

## Done
Existing tests green, `check:mojibake` clean, HTML entities for punctuation in JSX, handover in
`docs/briefs/HANDOVER-headliners-web-p348.md`. State what you did not walk.
