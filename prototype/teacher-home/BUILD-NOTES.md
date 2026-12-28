# Teacher area: notes for the build

## No site header on the area screens (owner, 2026-12-28)
Teacher home, Teacher details, Your areas and the DJ twins show NO global two-row site header
(search, menu, Raffles / Dancers / Community / Profile). Today the live routes draw it; the build
must turn it off for /account/t, /account/t/details, /account/dj, /account/dj/details and
/account/areas (the same way the dancer area owns its own top: see `ownChrome` in
`src/components/AppChrome.tsx`). The way back to the public site is the calendar link on the left
of the area bar. Nothing else on these screens used the removed header. The footer stays.

## The bell on the teacher and DJ bar (owner, 2026-12-28; new on live)
The drawing mounts the real `src/modules/dancer-app/shell/DancerBell.tsx` in the area bar, left of
the Switch button, the same place as on the dancer bar. Live today only `DancerAppShell` mounts it.
The build must:
1. Mount `DancerBell` in the teacher / DJ / Your areas bar behind the same switch
   (`DANCER_BELL_ENABLED`, `shell/bellFlag.ts`), lazy like the shell does (`lazyWithRetry`), so it
   adds nothing to the first load. `AreaBar` takes it as the `bell` prop.
2. Give it its colours. The bell and its dropdown read `.da-tap`, `--card`, `--fg`, `--mut` and
   `--line`, which exist only inside `[data-profile="dancer"]` (dark values). On the white bar the
   drawing wraps it in `.th-bell` (look.css) and sets light values; the build needs the same.
3. Keep the bundle rule written in DancerBell.tsx (no static import of the nights or party chat
   code) and add the bell chunk to the teacher routes in `perf-budgets.json` if the budget asks.

Nothing new is needed for data or permissions: every read is the signed-in person's own (their
nights, tickets, party chat, the "rate a night" pick), the same reads the dancer bar makes.

Open product point (owner decides, not blocking the drawing): the list is the DANCER list. There
are no teacher alerts today (for example "an organiser added you to a line-up"); a teacher-only
list would need new stored data, which D4 rules out for this job. Tapping a rate or party alert
opens a dancer-area screen, so the person leaves the teacher area. A person with no dancer nights
always sees "No alerts right now".

## Dancer bar at 320 wide (owner, 2026-12-28)
Under 340px the "Dancer" label (`.da-type-label` in `DancerAppShell`) is hidden so the logo shows
whole. Do the same in the real shell.
