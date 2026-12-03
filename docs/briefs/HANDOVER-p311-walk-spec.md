# Handover: P311 walk spec (PARTIAL)

Done: tests/e2e/raffle-photo-failure-walk.spec.ts (two cases: aborted upload, 500). Not in test:e2e.
Walk reaches the photo step, uploads once, types the name on step 2, goes Back, second pick fails: red error shows (asserted), screenshots in test-results/.
Left: the "exactly one report_client_error_v1 with Error: raffle_photo:upload:" assertion FAILS on the dev server (0 reports) because clientErrorReporter is disabled when import.meta.env.DEV is true. It needs `npm run build` then a server on 127.0.0.1:4173 (not available here: no react-router-serve in node_modules). Run on the Dell against a built app, then confirm.
Note: the photo step is the first step, so "earlier step input" is done via upload, name, Back.
