# Inventory: organiser bottom tabs, flag organiserLookYou (group 6 part A)

Source: main at 16b3395. Flag off = byte-identical tabs.

## Tabs (R4Shell.tsx, r4Model.ts)
| Tab | Path | Icon | Current rule (flag off) | Current rule (flag on) |
|---|---|---|---|---|
| home | P3_PATHS.home | house, 24 viewBox, stroke 2 | default | default |
| events | P3_PATHS.events | calendar | starts with events or `/create` | same |
| tickets | `${P3_BASE}/tickets` | ticket | starts with tickets | same |
| team (off only) | P3_PATHS.youTeam | two people | starts with `/you/team` | removed |
| you (on only) | P3_PATHS.you | person: circle head plus shoulders | n/a | any path starting with P3_PATHS.you |

State: `r4TabOf(pathname)` in R4Shell.tsx:27 (pure, no state). Words: `R4_TAB_WORD` r4Model.ts:11; new `R4_TABS_YOU`, `R4_TAB_WORD_YOU`. Class: `.r4-tabs` / `.r4-tab` (r4.css:52); flag on adds `.r4-tabs-you` (tokens 12px/600, #5f5248, current #a8461a, border #e4dbd2, min-height 44px). `pushed` hides the header on team pushes via path test (was `tab !== 'team'`, same result flag off).

## Paths under P3_PATHS.you shown with the tab bar
- surface.tsx:34,53,84,87,101 (You hub, Team back links; hub is a tab frame, children pushed).
- youRows.ts:63 (hub Team row to youTeam), AddPageScreen.tsx:27, PersonFlow.tsx:69, P3Routes.tsx:66, tickets/GetPaid.tsx:154,156 (`/you/get-paid` lights You with flag on; GAP: previously Home).
- R4Home.tsx:52,130 and R4DoorInvite.tsx:92, R4DoorInviteV2.tsx:32 link to youTeam (still valid).
- shell/pushed.ts:15: `/you/*` children are pushed (no header); unchanged.
- Admin app and public page: not touched; no tab bar there (not searched, outside this repo).

GAPs: none that change routes. Coverage: 6 files list You paths, all still reachable; 0 route changes.
