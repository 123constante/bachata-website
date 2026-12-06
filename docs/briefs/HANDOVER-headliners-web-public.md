# Handover: headliners web public (slice 2 of 3)

Done: `FestivalHeadliners.tsx` (4-col grid, centred single act, bottom sheet via ui/sheet, View profile emits
`festival-lineup`), switch in `FestivalDetail.tsx` LINEUP (flag on AND headliners > 0, else old section untouched;
nothing renders while detail loads, as before), 9 vitest tests.
Fonts: page tokens (Bebas Neue / JetBrains Mono) instead of Barlow/Space Mono, per the brief's font note.
Left: slice 3; flag stays off until VITE_ENABLE_FESTIVAL_HEADLINERS=true.
tsc run (tsconfig.app.json): 0 errors in branch files.
Not verified: 390x844 browser walk with prod-shaped data; real-device tap/focus return.
