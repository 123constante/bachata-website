# Handover: festival-feed PR1 (screens, flag OFF)

Done: `homeFestivalRows` flag (VITE_ENABLE_HOME_FESTIVAL_ROWS), TimePills festival branch, LookRow 2-line title + one-line stamp, RemoteFestivalRow look with city, tests in `src/modules/home-map/__tests__/festivalRows.test.tsx`.
City rule: `event.area || event.venue_name` (MapEvent has no country field, so no ", Country").
Left: PR open (worker could not run gh pr), 390x844 walk, pre-ship gate.
tsc: 0 errors on this branch; home-map vitest 214/214 pass.
