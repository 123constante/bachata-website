# Brief: State looks, part A: shared kit screen and the Event page (flag organiserMatchStates)
Brief-version: 2
Branch: claude/match-states-a
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 220 lines
Design: frozen mockup states-kit (owner "build this" 2026-12-11). The exact values are below. Build from these values, not from a description.

## Goal
One standard look for loading, slow signal, no signal, error and not yours. This part builds the shared pieces and mounts them on the Event page gate. Flag OFF = today's screens exactly. Look only: no new data call, no save.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. End the PR body with the coverage count "0 new fields, 1 new state (slow signal line), 0 GAP".

## Context
1. src/modules/organiser/ui/StateKit.tsx and stateKit.css already hold LoadingShapes, SlowSignal, useSlowAfter, NoSignalBanner and StateBlock. Reuse them. Change in stateKit.css: font-family becomes "Inter Variable",Inter,system-ui,sans-serif.
2. Add to StateKit.tsx:
   - `useOnline()`: true/false from navigator.onLine plus the window online and offline events.
   - `KitScreen({ back, children, testId })`: wrapper with class org-state-kit and org-screen. When not online it renders NoSignalBanner first. Then a nav row (min-height 40px; class org-nav) holding, when `back` is given, a text button `‹ {back.label}` (class org-link; colour #b9481a; weight 600; 15px; min-height 40px; inline-flex, centred). The row is rendered empty when there is no back. Then children.
   - `KitLoading({ layout, back, onRetry, testId })`: KitScreen + LoadingShapes; after useSlowAfter(true) it adds SlowSignal under the shapes.
3. New css: .org-screen { padding: 10px 16px 20px; min-height: 100dvh; box-sizing: border-box; background: #fff }. .org-nav { display:flex; align-items:center; min-height:40px }. The ‹ and label are separated by one normal space. Do not change other existing rules.
4. src/modules/organiser/p3/screens/EventPage.tsx, WorkspaceGate, only when flags.organiserMatchStates:
   - pending: `<KitLoading layout="event" back={My events} onRetry={ws.refetch}>`, testId p3-event-loading.
   - error: `<KitScreen back={My events}><StateBlock kind="error" onRetry={ws.refetch}/></KitScreen>`, testId p3-event-error.
   - access refusal and not found: `<KitScreen back={My events}><StateBlock kind="not-yours" onGoToEvents={...}/></KitScreen>`, testIds p3-event-notyours and p3-event-notfound.
   "My events" navigates to P3_PATHS.events (react-router navigate).
   Flag OFF keeps today's four renders byte for byte.

## Tests
New file src/modules/organiser/p3/screens/__tests__/matchStates.flag.test.tsx (new): flag off = today's testids and words; flag on = loading shapes plus back link, slow line and Try again after 6 seconds (fake timers), banner when offline, error and not-yours words, back link goes to My events. Run the flag-on tests against the unchanged code first: they must fail there.

## What main lacks
- flag organiserMatchStates (VITE_ENABLE_ORGANISER_MATCH_STATES, default false) -- grep: organiserMatchStates
- KitScreen and useOnline -- grep: KitScreen

## Files
- src/lib/featureFlags.ts (add the flag next to organiserMatchStart)
- src/modules/organiser/ui/StateKit.tsx
- src/modules/organiser/ui/stateKit.css
- src/modules/organiser/p3/screens/EventPage.tsx
- src/modules/organiser/p3/screens/__tests__/matchStates.flag.test.tsx (new)

## Do NOT touch
INVENTORY.md, R4Shell.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files. If KitScreen cannot be exported without editing ui/index.ts, import it from ./StateKit directly.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) filled; tests green; every CI job step that applies has been run and the per-job table is in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
