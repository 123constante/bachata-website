# Brief: State looks, part B: Home, My events and New event (flag organiserMatchStates)
Brief-version: 2
Branch: claude/match-states-b
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 200 lines
Design: frozen mockup states-kit (owner "build this" 2026-12-11). Build from the values here and in the shared kit, not from a description.

## Goal
Loading, slow signal and error on Home, My events and New event use the same shared kit part A built. Flag OFF = today's screens exactly. Look only: no new data call, no save.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. End the PR body with the coverage count "0 new fields, 1 new state (slow signal line), 0 GAP".

## Context
Never run `gh api`. The shared pieces already exist on main in src/modules/organiser/ui/StateKit.tsx: KitLoading({layout, back, onRetry, testId}) (slow line and Try again after 6 seconds are built in), KitScreen({back, children, testId}) (shows the no-signal banner itself when offline) and StateBlock({kind:'error', onRetry}). Reuse them unchanged. stateKit.css already hides the shell chrome around a KitScreen. Worked example: WorkspaceGate in src/modules/organiser/p3/screens/EventPage.tsx.

1. Home, only when flags.organiserMatchStates && flags.organiserHomeV2 && flags.organiserMatchHome:
   - R4Home.tsx, the `r.loading || c.loading` return: `<KitLoading layout="form" onRetry={c.retry} testId="r4-home-loading">` (no back link).
   - R4HomeMatch.tsx, the stripe-pending skeleton return: `<KitLoading layout="form" onRetry={() => void stripe.query.refetch()} testId="r4-home-skeleton">`.
   - R4HomeMatch.tsx, the `c.error && rows.length === 0` return: `<KitScreen testId="r4-home"><StateBlock kind="error" onRetry={c.retry}/></KitScreen>`.
2. My events, only when flags.organiserMatchStates (inside R4EventsMatch.tsx, which only renders in the new look):
   - the loading return: `<><RemovedToast /><KitLoading layout="list" onRetry={c.retry} testId="r4-events-loading" /></>`.
   - new, after the loading return: if `c.error && c.rows.length === 0`, return `<KitScreen testId="r4-events"><StateBlock kind="error" onRetry={c.retry}/></KitScreen>`.
3. New event, only when flags.organiserMatchStates (CreateFlow.tsx, default export CreateFlow):
   - home pending: `<KitLoading layout="form" back={My events} onRetry={() => void home.refetch()} testId="p3-new-loading">`.
   - !home.data: `<KitScreen back={My events} testId="p3-new-home-error"><StateBlock kind="error" onRetry={() => void home.refetch()}/></KitScreen>`.
   - "My events" = {label: 'My events', onClick: navigate(P3_PATHS.events)}. Call useNavigate at the top of the component, before any return.
4. Do not add a no-signal banner to ready screens (part C does that once in the shell). Do not add a "not yours" state to these three screens: they have no refusal case.
5. Flag OFF keeps every return byte for byte. A hook must never sit after an early return.

## Tests
New file src/modules/organiser/p3/r4/__tests__/matchStates.partB.flag.test.tsx: for each of Home, My events, New event: flag off = today's testids and words; flag on = loading shapes, slow line and Try again after 6 seconds (fake timers), error words and Try again calls the retry. New event also: back link goes to My events. Run the flag-on tests against the unchanged code first: they must fail there.

## What main lacks
- kit states on Home, My events, New event. grep: `organiserMatchStates` is found today only in featureFlags.ts, EventPage.tsx and its test.

## Files
- src/modules/organiser/p3/r4/R4Home.tsx
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/R4EventsMatch.tsx
- src/modules/organiser/p3/new/CreateFlow.tsx
- src/modules/organiser/p3/r4/__tests__/matchStates.partB.flag.test.tsx (new)

## Do NOT touch
INVENTORY.md, StateKit.tsx, stateKit.css, R4Shell.tsx, featureFlags.ts, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) filled; tests green; every CI job step that applies has been run and the per-job table is in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
