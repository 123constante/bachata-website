# flagclean M2b handover

Done: three server tests no longer set or test the event-subdomain OFF switch.
- app/lib/eventRootForward.test.ts: dropped ON const (calls pass `{}`), beforeEach stubEnv, "flag off -> null", "flag off -> resolver never called".
- tests/festivalLoaderSubdomain301.test.ts: dropped all stubEnv lines, header comment updated, and the two "switch OFF" cases (they asserted OFF behaviour, which no longer exists).
- app/routes/index.homeOnRoot.test.tsx: dropped the `delete process.env.EVENT_SUBDOMAIN_LINKS` line; no case relied on OFF.

Left: M2c (app/ non-test files, env vars).

Verified: `npx vitest run app/lib app/routes tests/festivalLoaderSubdomain301.test.ts` 39 files / 597 tests pass.
Not verified: tsc, browser walk (tests only).
