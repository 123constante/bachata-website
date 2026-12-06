# Handover: headliners-web-p348

## INVENTORY.md (states, file:line, gaps)
Paths under `src/modules/organiser/p3/`. Lines are as on main before this branch.

| State | Where | Gap |
|---|---|---|
| `/edit`, v2 off, any format | `shell/P3Routes.tsx:119` (R4EditNight) | none |
| `/edit`, v2 on, weekly / one-off | `P3Routes.tsx:119` ToEditor, redirect to event page | none (kept) |
| `/edit`, v2 on, festival / course / festival's series | `P3Routes.tsx:119` redirect to event page, which is R4Night, whose row links to `/edit` | GAP: loop (fixed) |
| Gate | `v2/EditorGate.tsx:11` | GAP: no way to swap the editor (fixed, `editor` prop) |
| Headliners loading | `screens/HeadlinersScreen.tsx:85` | ok |
| Offline on open | same, query paused so the loading line stayed | GAP (fixed) |
| Load error | `HeadlinersScreen.tsx:88` | ok |
| Unsaved picks + reconnect | read query | GAP: refetchOnReconnect on (fixed) |
| Unsaved picks + Back with picker open | picker rendered after the leave sheet | GAP (fixed: picker closes while the sheet is up, picks kept) |
| Add buttons enabled / disabled | `HeadlinersScreen.tsx:49,166` | GAP: disabled stayed orange (fixed, #9CA3AF) |

Coverage: 10 states, 6 with a gap, 6 fixed, 0 left open.

## Done
- Fix 1: `R4EditorGate` takes `editor`; `/edit` with v2 on is the gate with `editor={<ToEditor />}`, `fallback={<R4EditNight />}`, same `lazyScreen` frame and back target.
- Fix 2: items 1 to 4 in `HeadlinersScreen.tsx`.
- Tests written first and seen failing: `editorGate.test.tsx` (weekly-redirect assertion failed on unfixed gate), `headlinersScreen.test.tsx` (5 failing before the fix). `routes.flag.test.tsx` gate stub now honours `editor`.

## Checks
- `npx vitest run src/modules/organiser/p3`: all green after the stub fix.
- `npm run check:mojibake`: clean.
- tsc run on the pre-handover tree: 0 errors (no output from `npx tsc --noEmit -p .`).

## Not verified
- Browser walk at 390x844 (not done).
- Preview URL, PR, and CI per job: no PR opened (`gh` is not allowed in this run); the owner or orchestrator must open it.
- Real-data shape survey (no data change; routing and button style only).
- `scripts/prepush-check.mjs` not run; `npm run pre-ship` not run.
