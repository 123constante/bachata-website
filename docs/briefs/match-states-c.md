# Brief: State looks, part C: event Tickets screen and the no-signal banner (flag organiserMatchStates)
Brief-version: 2
Branch: claude/match-states-c
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 200 lines
Design: frozen mockup states-kit (owner "build this" 2026-12-11). Build from the values here and in the shared kit, not from a description.

## Goal
The event's Tickets screen (events/:seriesId/tickets) uses the shared kit for loading, slow signal and error, and every R4 organiser screen shows the no-signal banner when offline. Flag OFF = today's screens exactly. Look only: no new data call, no save.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. End the PR body with the coverage count "0 new fields, 1 new state (no signal banner), 0 GAP".

## Context
Never run `gh api`. The shared pieces exist on main in src/modules/organiser/ui/StateKit.tsx: KitLoading({layout, back, onRetry, testId}) (slow line and Try again after 6 seconds are built in), KitScreen({back, children, testId}) (shows the banner itself when offline), StateBlock({kind:'error', onRetry}), NoSignalBanner({testId}) and useOnline(). Worked example: WorkspaceGate in src/modules/organiser/p3/screens/EventPage.tsx.

1. TicketList.tsx, component `Loaded` only, when flags.organiserMatchStates:
   - back = {label: 'Event', onClick: () => nav(P3_PATHS.event(seriesId))}.
   - state.kind === 'loading': `<KitLoading layout="hero" back={back} onRetry={() => void types.refetch()} testId="tix3-loading" />`.
   - state.kind === 'error': `<KitScreen back={back} testId="tix3-error"><StateBlock kind="error" onRetry={() => void types.refetch()} /></KitScreen>`.
   - ready: unchanged. TicketListView is not changed. All hooks stay above the new returns.
2. R4Shell.tsx, only when flags.organiserMatchStates: call useOnline() (always, hooks never conditional) and render, when offline, `<div className="r4-nosignal" data-testid="r4-nosignal"><NoSignalBanner /></div>` as the first child inside EventChoiceProvider's R4PickerCtx.Provider, as a single `{cond && ...}` expression so that going offline or online never remounts the screen below (a half-typed form keeps its text). Import './../../ui/stateKit.css' is not needed: StateKit.tsx already imports it.
3. stateKit.css: `.r4-nosignal{padding:10px 16px 0}` and hide the shell banner when the screen already shows one, so there is never a double: `.r4-look:has(.r4-main .org-banner) .r4-nosignal,.r4-look:has(.org-state-kit.org-screen) .r4-nosignal{display:none}`. Check that pushed screens (no .r4-main) with a KitScreen are covered by the second selector.
4. StateKit.tsx, KitScreen back button: the raw glyph becomes `<span aria-hidden="true">&lsaquo;</span>`, visible text unchanged.
5. Do NOT change R4Tickets.tsx (the Tickets tab is not in this mockup).

## Tests
New file src/modules/organiser/p3/r4/__tests__/matchStates.partC.flag.test.tsx: Tickets screen flag off = today's testids and words; flag on = hero loading shape, slow line and Try again after 6 seconds (fake timers), error words and Try again calls refetch, back goes to the event. Shell: flag off shows no banner offline; flag on shows it offline, removes it online, and a value typed in an input inside the outlet survives offline then online. Back button accessible name is "My events" with no glyph. Run the flag-on tests against the unchanged code first: they must fail there.

## What main lacks
- kit states on the event Tickets screen and the shell banner -- grep: matchStates.partC

## Files
- src/modules/organiser/p3/tickets3/TicketList.tsx
- src/modules/organiser/p3/r4/R4Shell.tsx
- src/modules/organiser/ui/StateKit.tsx
- src/modules/organiser/ui/stateKit.css
- src/modules/organiser/p3/r4/__tests__/matchStates.partC.flag.test.tsx (new)

## Do NOT touch
INVENTORY.md, R4Tickets.tsx, TicketEditor.tsx, featureFlags.ts, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations.
