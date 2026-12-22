# Cloudflare Workers deploy (stage C)

Workflow: `.github/workflows/deploy-cloudflare.yml` (name `Deploy Cloudflare`).
Env split: `scripts/cf-deploy-env.mjs`. Tests: `tests/cfDeploy.test.ts`.
Worker code and switch-day background: `docs/handover/cf-website.md`.

The Worker deploys NEXT TO Vercel. Vercel stays the live origin until a Worker
Route is added in the Cloudflare dashboard. Nothing here changes what visitors see.

## What a run does

1. Skips (green, `::notice::`) unless all of these are set, or when main has moved on:
   `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `CLOUDFLARE_DEPLOY_TOKEN`,
   variable `CLOUDFLARE_ACCOUNT_ID`.
2. `npm ci`, `vercel@64.7.0`, `vercel pull --yes --environment=production`.
3. `node scripts/cf-deploy-env.mjs` splits `.vercel/.env.production.local` into a
   build file (sourced by the build step only) and a runtime secrets JSON. It
   prints names, never values: every name that was empty in the pull, and every
   name `vercel@64.7.0` wrote as the `[SENSITIVE]` placeholder. Sensitive Vercel
   values are NOT pulled empty: the CLI writes `NAME="[SENSITIVE]"`. That exact
   value is treated as empty before the GitHub fallback and the required checks,
   so it is never uploaded as a secret or baked into the build.
4. Build: the pulled values, then `CI=1 CF_WORKERS=1 VERCEL_ENV=production
   VERCEL_DEPLOYMENT_ID=cf-<sha>-<run_id>-<run_attempt> VERCEL_GIT_COMMIT_SHA=<sha>
   VITE_VERCEL_ENV=production VITE_VERCEL_GIT_COMMIT_SHA=<sha>
   NODE_OPTIONS=--max-old-space-size=6144 npm run build` (the same command as
   `vercel.json` `buildCommand`). `VERCEL_SKEW_PROTECTION_ENABLED` stays unset:
   skew pinning is Vercel-only.
5. `node scripts/cf-carry-assets.mjs --from https://www.bachatacalendar.co.uk`.
6. `npx --no-install wrangler deploy --secrets-file <json> --var VITE_VERCEL_GIT_COMMIT_SHA:<sha>`,
   plus `--var CF_VERCEL_ORIGIN:1` only when the variable `CF_VERCEL_ORIGIN` is `1`.
   `CF_HOST_OVERRIDE` is never passed; `global_fetch_strictly_public` is never set.
7. Without `CF_VERCEL_ORIGIN=1`: smoke the workers.dev URL (`/terms` 200, and
   `/robots.txt`, a `public/` file, carries `X-Frame-Options` from `_headers`).
   With it: dispatch `cloudflare-purge-on-deploy.yml` and `prod-smoke.yml`.

A red run trips `post-merge-prod-alarm.yml`. While `CF_VERCEL_ORIGIN` is not `1`
that opens or updates a `cloudflare-deploy-red` issue only: no auto-merge brake,
and the alarm never rolls Vercel (or anything) back. With `CF_VERCEL_ORIGIN=1` a
red is a full brake, like a red Vercel deploy.

## Variables and secrets (who sets each)

| Name | Kind | Set by | Purpose |
|---|---|---|---|
| `CF_DEPLOY_ENABLED` | repo variable | owner | `true` = every push to main deploys. Unset = only manual runs. |
| `CF_VERCEL_ORIGIN` | repo variable | owner, at the switch | `1` = Worker fronts Vercel: `--var CF_VERCEL_ORIGIN:1`, purge + Prod Smoke, `REVALIDATE_SECRET` required. Never `1` without a Worker Route. |
| `CLOUDFLARE_ACCOUNT_ID` | repo variable | owner | Account for `wrangler deploy`. |
| `CLOUDFLARE_DEPLOY_TOKEN` | secret, environment `trusted` | owner | Workers deploy token (Account > Workers Scripts > Edit). NOT the purge-only `CLOUDFLARE_API_TOKEN`. Registered in `.github/automation/secrets-register.json` as `exists: false` until created. |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | secrets | existing | Same as the Vercel Actions deploy; used only for `vercel pull`. |
| `IO_HEALTH_SECRET` | secret, environment `trusted` | existing | Fills the Worker value when `vercel pull` gives it empty or as `[SENSITIVE]`. |
| `SUPABASE_SERVICE_ROLE_KEY`, `REVALIDATE_SECRET`, `OG_BAKE_SECRET` | secrets, environment `trusted` | owner pastes each value (the same one Vercel holds) into environment `trusted` | Vercel holds these as sensitive, so `vercel pull` gives `[SENSITIVE]`, which is never uploaded. The GitHub secret of the same name then fills the Worker value. Registered in `.github/automation/secrets-register.json` as `exists: false` until created; until then an empty value is not uploaded and the Worker keeps what it has (or `npx wrangler secret put <NAME>` once). |

## Runtime names (uploaded as Worker secrets)

The authoritative list is `RUNTIME_NAMES` in `scripts/cf-deploy-env.mjs`;
`tests/cfDeploy.test.ts` greps `app/`, `workers/`, `api/`, `src/lib/` and
`middleware.ts` for `process.env.*` (and `env.*` in helpers defaulting to
`process.env`) and fails on any name in neither `RUNTIME_NAMES` nor
`NOT_RUNTIME`. At this commit:

- Uploaded: `SITE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `VITE_ENABLE_TEACHER_DETAIL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SERVICE_KEY`,
  `OG_BAKE_SECRET`, `IO_HEALTH_SECRET`, `REVALIDATE_SECRET`, `HOME_ON_ROOT`,
  `LONDON_301`, `ORGANISER_SUBDOMAIN_LINKS`, `ORGANISER_SUBDOMAIN_TEST_LABELS`,
  `EVENT_SUBDOMAIN_TEST_LABELS`, `OG_BRANDED_CARD_ENABLED`, `OG_WHOLE_FLYER_MODE`,
  `OG_WHOLE_FLYER_EVENT_IDS`, `EVENT_SEO_TITLES`, `BOOT_WATCHDOG`, `HEAD_SKEW_COOKIE`,
  `VITE_RELEASE`.
- Not uploaded, on purpose: `VERCEL_DEPLOYMENT_ID` (baked at build time),
  `VERCEL_SKEW_PROTECTION_ENABLED`, `VERCEL_GIT_COMMIT_SHA`, `VERCEL_ENV`,
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ZONE_ID` (the zone purge runs on the
  Vercel leg only), `VITE_ENABLE_PEOPLE_SSR` and `VITE_ENABLE_SITE_HEADS_SSR`
  (route config, build time), `VITE_VERCEL_GIT_COMMIT_SHA` (sent as `--var`).
- Required: `SUPABASE_URL`, `SUPABASE_ANON_KEY` empty or `[SENSITIVE]` = exit 1
  (no deploy); with `CF_VERCEL_ORIGIN=1`, `REVALIDATE_SECRET` empty or
  `[SENSITIVE]` = exit 1. Other missing wanted values are listed on a `MISSING:`
  line and the deploy goes on.
- A `VITE_*` value that is `[SENSITIVE]` = exit 1 unless the workflow sets it
  itself (`VITE_VERCEL_ENV`, `VITE_VERCEL_GIT_COMMIT_SHA`): baked as the
  placeholder, the flag would behave differently from Vercel. Fix: make that
  variable non-sensitive in Vercel. A non-`VITE_*` placeholder is just dropped.

Parser: the CLI writes `` `${key}="${escapeValue(value)}"` ``, and escapeValue
replaces only newline and CR. Quotes and backslashes are raw, so a double-quoted
value is everything up to the last `"` on its line, with only `\n` and `\r`
expanded (JSON and `a\tb` values arrive as typed).

Empty and placeholder values are left out of the secrets file. `wrangler deploy --secrets-file`
(wrangler 4.176.2 `--help`): "Applies additively with secrets from previous
deployments - omitted secrets will not be deleted." So an empty pull never wipes
a secret already on the Worker. The flip side: a flag DELETED in Vercel keeps its
last value on the Worker. To turn a flag off, set it to `false` in Vercel (or
`wrangler secret delete <NAME>`), never just remove it. The JSON form is used
because wrangler expands `$VAR` in dotenv secrets files.

## Routes, cache, rollback

- `wrangler.jsonc` has no `routes`. In wrangler 4.176.2's `triggersDeploy`,
  routes are only published when the config lists some (`if (routesOnly.length
  > 0) deployments.push(publishRoutes(...))`), so a deploy leaves a Worker Route
  made in the dashboard alone. Read from the installed wrangler source;
  developers.cloudflare.com was not reachable from the session that wrote this.
- Route pattern at the switch: `www.bachatacalendar.co.uk/*` (and the apex if it
  is served). It must NOT cover `media.bachatacalendar.co.uk` (R2 images); never
  use `*.bachatacalendar.co.uk/*` or `*bachatacalendar.co.uk/*`.
- Workers Cache and a new version: NOT verified (docs not reachable). The cache
  key carries no version, so assume entries made by the previous version survive
  a deploy. HTML is purged by the zone purge the workflow dispatches with
  `CF_VERCEL_ORIGIN=1`; whether a zone purge also clears Workers Cache is the
  first thing to check on the test deploy (request a page, deploy, request again
  and compare). If it does not, add a Workers Cache purge after deploy before the
  switch.
- Purge range: the workflow reads the live `/api/version` id. A Worker id is
  `cf-<sha>-<run>-<attempt>`, so the previous Worker commit is known and the
  purge is `scope=html` over that range; anything else (Vercel's `dpl_` id
  before the first Worker deploy, a failure) = `scope=everything`.
  `cloudflare-purge-on-deploy.yml` accepts a Workers deploy as is: `deploy_sha`
  40-hex, `deploy_url` the live `https://www.bachatacalendar.co.uk`, `creator`
  the actor, `base_sha` empty or 40-hex.
- Switch order: (1) add the Worker Route, (2) set repo variable
  `CF_VERCEL_ORIGIN=1`, (3) dispatch `Deploy Cloudflare` at once. Between (1)
  and the end of (3) the Worker runs without `CF_VERCEL_ORIGIN:1`: no `/assets/*`
  fallback to Vercel and no purge forwarding, so keep that window to minutes.
- Rollback = remove the Worker Route (traffic goes straight back to Vercel) AND
  unset `CF_VERCEL_ORIGIN` (otherwise a later Worker red still pulls the full
  auto-merge brake). `npx wrangler rollback` only changes which Worker version
  answers.

## cloudflare-firewall

`vercel-firewall.json` is the reviewed source today. Of its rules, only the
`ai_bots` managed rule (`action: deny`) is enforcing. Everything else logs:
`bot_protection` (log), every active CRS group (`gen`, `rce`, `sqli`, `xss`: log).
The two custom rules are bypasses: `/api/revalidate` (Supabase pg_net must
never be challenged) and named AI search / on-request fetchers
(`OAI-SearchBot`, `PerplexityBot`, `ChatGPT-User`, `Claude-User`,
`Claude-SearchBot`, `Perplexity-User`, `MistralAI-User`, `DuckAssistBot`).

What Cloudflare must apply in its place once Vercel is gone (dashboard,
zone `bachatacalendar.co.uk`):

1. **Security > Bots > "Block AI bots"** (Bot Fight Mode page / Super Bot Fight
   Mode on paid plans): set to block on all pages. This blocks Cloudflare's
   "AI Crawler" verified-bot category (training crawlers such as GPTBot,
   ClaudeBot, CCBot). Search engine crawlers (Googlebot, Bingbot) are a
   different category and are not blocked by it.
2. The named search / user fetchers in the Vercel bypass rule: the closest match
   is **AI Crawl Control** (formerly AI Audit), which lists each AI crawler with
   its own Allow / Block toggle. Allow each name in the bypass list there.
3. `/api/revalidate`: a WAF custom rule `http.request.uri.path eq "/api/revalidate"`
   with action **Skip** (all remaining custom rules, Bot Fight Mode / Super Bot
   Fight Mode) placed first, so pg_net is never challenged.

Said plainly: this could NOT be checked against Cloudflare's docs from here
(developers.cloudflare.com blocked in the session). Two things may not match
exactly: (a) Cloudflare classifies by verified-bot identity, not by
User-Agent substring, so a name Cloudflare does not list in AI Crawl Control
cannot be allowed there (a Skip custom rule on `http.user_agent contains "<name>"`
is the fallback, and it is spoofable just like the Vercel rule); (b) whether
"Block AI bots" treats on-request fetchers (`ChatGPT-User`, `Claude-User`) as
AI crawlers is a Cloudflare decision that may change. Check the dashboard and the
Security Events log on the day before removing `vercel-firewall.json`.
