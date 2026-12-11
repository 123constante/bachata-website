# BRIEF city-home-1c-probes (CI probes follow "/" when HOME_ON_ROOT is on, pass in both switch states)

Size: 3 files, about 60 lines. Branch claude/city-home-1c. Base origin/main.

Why: with HOME_ON_ROOT on, the London home is served at "/" (200, no redirect). With it off, "/" is
still a 307 to /city/london-gb. /city/london-gb stays 200 in BOTH states until the later 301 (PR2), so
those probes stay as they are. Add a "/" probe that accepts either state, and fails on anything else.

Change:
1. `.github/workflows/deploy-production-trial.yml` (probe step near line 219) and
   `.github/workflows/post-merge-prod-alarm.yml` (probe step near line 72): keep the loop over
   `/tonight /city/london-gb` unchanged. After it add a probe of `/` with the same bypass header, no -L,
   same 3 attempts: pass when code is 200, or when code is 307 AND the `redirect_url` (curl -w '%{redirect_url}')
   ends with `/city/london-gb`. Anything else (404, 500, 301, a different target) sets fail=1.
   Print `/ -> <code> (<on|off>)` where on = 200, off = 307.
2. `tests/synthetic/prod-ssr-health.spec.ts`: add one test `home / renders clean (switch on or off)`:
   `page.goto('/', { waitUntil: 'networkidle' })`, then assert the final URL path is `/` or
   `/city/london-gb`, the response is ok, and run the same `assertHealthy` the london test uses.
   Do not change the existing /city/london-gb tests.
3. `.github/workflows/synthetic-ssr-monitor.yml`: only the failure-message text near line 134: name `/`
   as a third page that can fail. No other change.

Do NOT change check-doc-weight, check-lighthouse, perf-ab, preview-shots (their /city/london-gb target
is valid in both states until PR2; note this in the PR body). Do not turn the switch on. No app code.

Tests: run `npm run typecheck` and the unit tests touching `tests/previewProbe.test.ts` if a script
changed (none should). Validate both workflow files parse (`node -e` with the yaml package or
`actionlint` if present). Dry-run the new probe shell block against https://www.bachatacalendar.com with
no bypass header only to confirm the 307 branch logic prints `/ -> 307 (off)`; do not store any secret.

Push to claude/city-home-1c, open one PR. Add `docs/briefs/HANDOVER-city-home-1c.md` (3 lines: what
was probed, both states, scripts left on /city/london-gb until PR2).
