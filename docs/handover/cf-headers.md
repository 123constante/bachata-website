# Handover: cf-headers (dispatch dt_7bf0d484bb53)

Brief: `brief/cf-headers` `docs/briefs/cf-headers.md` (sha 73c6b3e9). Branch `claude/cf-headers`.

## Done
- A. HSTS `max-age=63072000` on every Gateway answer (`withHsts`, one exit in `workers/app.ts`) and on static files (`_headers` `/*` block from `assetsHeadersFile`).
- B. `public, max-age=0, must-revalidate` when an app or middleware answer has no Cache-Control; never replaces, never makes a response storable.
- C. `SUPABASE_SERVICE_ROLE_KEY`, `REVALIDATE_SECRET`, `OG_BAKE_SECRET` in `GITHUB_FALLBACK`, passed from environment `trusted`, registered `exists: false`, docs table updated.
- Tests: `tests/cfHeaders.test.ts` (17/20 red on main 1c2b5ef), `cfDeploy`/`cfWorkersGateway` assertions updated.
- PR body ready in `docs/handover/cf-headers-pr-body.md` (both PR body checks exit 0).

## Left / next steps
- **PR not opened by the worker**: the routine forbids `gh api` and the session has no other PR path. Owner (or orchestrator) opens it from
  https://github.com/123constante/bachata-website/pull/new/claude/cf-headers with that body.
- Owner: create the three secrets in environment `trusted` (same values Vercel holds), then flip `exists` to true in the register and drop the `absent_readers` lines.

## Not verified
- No Cloudflare deploy, no live comparison. Full `npm run test:unit` stalled at the 10-minute sandbox limit (965 files ran; failures only in live-DB/network contract tests and a temp-repo precondition test). `npm run lint`: 8 red links, all in untouched `src/` files (pre-existing).
- tsc: `npm run typecheck` 0 errors on the branch head (workers/ is in no tsconfig include; the Worker bundle built and `wrangler deploy --dry-run` passed).
- tsc run on a97a32f: 0 errors in branch files (`npm run typecheck`).
