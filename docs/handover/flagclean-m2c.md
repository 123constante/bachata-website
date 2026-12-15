# flagclean M2c handover

Done: removed all calls to eventSubdomainLinksEnabled / eventHostServable in cloudflarePurge.ts, eventRootForward.ts (dropped unused `env` param; test call sites updated), event.tsx, festival.tsx, sitemap.tsx (event block only). Stale flag comments fixed. eventSubdomain.ts untouched.
Left: M2d (delete the two functions and their tests).
Verified: grep shows only eventSubdomain.ts + eventHostForward.test.ts; vitest app/lib app/routes tests/festivalLoaderSubdomain301.test.ts 39 files / 597 tests pass; tsc --noEmit: 0 errors in branch files.
Not verified: browser walk (no screen change), CI jobs, PR not opened.
