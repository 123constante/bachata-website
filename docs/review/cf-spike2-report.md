# Spike 2 report: Cloudflare Workers redirects, middleware, cache, purge (throwaway)

Branch `claude/cf-spike2` (from `claude/cf-spike-local`), brief `docs/briefs/cf-spike2.md` (brief-version 2,
sha 219883b9), run 2026-12-22. **Never merge. Nothing was deployed**; no `wrangler login`, dry run only.
Ticket dt_33f4adb3882e.

## Answer

| # | Done-when item | Verdict |
|---|---|---|
| 0 | `CF_WORKERS=1` build on a clean `npm ci` | **PASS** (needed `.npmrc legacy-peer-deps=true`) |
| 1 | Every `vercel.json` redirect rule matching | **PASS**: 32 rules, 68 rows, 0 failing |
| 2 | Bot UA gets the card, noindex, 404s | **PASS** on real prod data |
| 3 | Two `?__host=` values never share a cached page | **PASS by construction, cache itself NOT PROVEN** (see below) |
| 4 | Purge by tag turns a HIT into a MISS | **NOT PROVEN**: local workerd has no Workers Cache (`ctx.cache` is `undefined`). Proven: the purge route answers **502, never 200**, when the purge cannot run |
| 5 | `/assets/*` immutable | **PASS** |

Docs: `developers.cloudflare.com` and `workers.cloudflare.com` are still blocked by this session's network
policy (`HTTP 403` from the agent proxy). The cache/exports config follows **wrangler 4.176.2's own
`config-schema.json`** (`exports.<Name>.cache.enabled`, top-level `cache.enabled`/`cross_version_cache`) and
the `ctx.cache` / `ctx.props` / `ctx.exports` shapes in `@cloudflare/workers-types` (`CacheContext.purge({ tags,
pathPrefixes, purgeEverything }) -> { success, errors }`). Re-check both against current docs before deploying.

## What changed

| File | Change |
|---|---|
| `workers/redirects.ts` (new) | Imports `vercel.json` and compiles its `redirects` + `headers` with **path-to-regexp 6.1.0** (Vercel's matcher; already in the lockfile, transitive). First match wins, query carried onto the destination, `#fragment` kept last. Header rules apply in file order; an empty value deletes (the embed `X-Frame-Options` rule); `Cache-Tag` is merged. Also renders the `/assets/(.*)` rule as a `_headers` file. |
| `workers/app.ts` | Two entrypoints. **`Gateway`** (default, uncached): `?__host=`, redirects, `middleware.ts` on its own `config.matcher` (a `next()` result = `x-middleware-next: 1` = pass through), then either renders directly (never-cache requests) or calls **`CachedApp`** via `ctx.exports.CachedApp({ props: { host, proto } })`. The internal URL is `https://cached-app.internal/__h/<host><path>?<query>`, so the host is in the cache key even though the key has no hostname, whether or not props take part in it. `CachedApp` maps `Vercel-CDN-Cache-Control` -> `Cloudflare-CDN-Cache-Control` and `Vercel-Cache-Tag` -> `Cache-Tag` **before** the cache sees the response, and forces `Cloudflare-CDN-Cache-Control: no-store` on any `Set-Cookie`, `private`/`no-store`, or response with no CDN directive. It also hands `context.workersCachePurge` (`this.ctx.cache.purge({ tags })`, throwing on `undefined` or `success:false`) to the app. |
| `wrangler.jsonc` | Name `bc-spike-tmp`, `workers_dev: true`, no routes, `exports.CachedApp.cache.enabled: true`. **Placeholder `vars` removed** (also `CF_WORKERS`, unused at runtime). |
| `app/routes/api.revalidate.tsx` | On Workers (`navigator.userAgent === "Cloudflare-Workers"`) or when `context.workersCachePurge` exists: purge all tags with it, 200 only on success, **502** on failure or when it is missing. The Vercel path is byte-for-byte the old code below that branch. |
| `vite.config.ts` (extra) | CF-only client plugin that emits `build/client/_headers` from the `vercel.json` `/assets` rule. |
| `.npmrc` (new) | `legacy-peer-deps=true`. |
| `workers/spike-check-redirects.mjs` (extra, test) | The table-driven redirect check. |
| `app/routes/api.revalidate.workers.test.ts` (extra, test) | 3 vitest cases for the Workers purge path. |

9 files instead of the brief's 8 because of the 3 extra files (two of them tests); the brief allows that.

## Build

Clean install without `.npmrc` fails:
```
$ npm ci --ignore-scripts
npm warn ... peerOptional vitest@"^4.1.0 || ^5.0.0" from @cloudflare/workers-utils@0.67.1
npm error `npm ci` can only install packages when your package.json and package-lock.json ... are in sync.
npm error Missing: @emnapi/core@1.11.3 from lock file ...
```
With `.npmrc` (`legacy-peer-deps=true`): `npm ci --ignore-scripts` exits 0.

**Exact build command:**
```
CF_WORKERS=1 VITE_SUPABASE_URL=https://stsdtacfauprzrdebmzg.supabase.co \
  VITE_SUPABASE_PUBLISHABLE_KEY=<publishable/anon key, from the environment> \
  npx react-router build
```
Exit 0, about 52 s. `build/server/wrangler.json` shows `"exports":{"CachedApp":{"type":"worker","cache":{"enabled":true}}}`,
`"vars":{}`, `"name":"bc-spike-tmp"`. `build/client/_headers` is:
```
/assets/*
  Cache-Control: public, max-age=31536000, immutable
```
The `VITE_*` values are baked into the build (server code reads `import.meta.env`), so they come from the build
environment, never from the repo.

Local run: `CF_WORKERS=1 npx vite preview --host 127.0.0.1 --port 8788 --strictPort` (workerd via Miniflare;
`--host` is needed because this container has no IPv6). Runtime values were in `build/server/.dev.vars`
(gitignored `build/`, deleted after the run): `SUPABASE_URL`, `SUPABASE_ANON_KEY` (the real **public**
publishable key, read with the Supabase MCP `get_publishable_keys`), `REVALIDATE_SECRET=spike-local-secret`.

`npx wrangler deploy --dry-run -c build/server/wrangler.json`: `Total Upload: 14646.53 KiB / gzip: 3809.66 KiB`,
accepted (no schema errors for `exports`/`cache`).

**Exact deploy command (for the owner's window, not run here):**
```
npx wrangler deploy -c build/server/wrangler.json --name bc-spike-tmp \
  --var SUPABASE_URL:https://stsdtacfauprzrdebmzg.supabase.co \
  --var SUPABASE_ANON_KEY:<publishable key>
printf %s "<a throwaway secret>" | npx wrangler secret put REVALIDATE_SECRET -c build/server/wrangler.json --name bc-spike-tmp
```
workers.dev only: `workers_dev: true`, no `routes`, no custom domain. Do **not** reuse the production
`REVALIDATE_SECRET`.

## 1. Redirects: PASS

`node workers/spike-check-redirects.mjs` (exit 0). Each `vercel.json` rule is read from the file, its
`:params` filled with a sample (`slug=london-gb`, `id=<uuid>`), and checked for status + exact `Location`,
with and without a query string. Negative rows check that no vercel.json rule answered (`X-Spike-Path`);
`/london-gb` -> `/city/london-gb` is the **app's own** legacy-city 308, which proves real city data loads.
```
OK   308 /london-gb/dancers -> /dancers
OK   308 /london-gb/dancers?utm_source=spike -> /dancers?utm_source=spike
OK   308 /london-gb/dancers/3f2c9a1e-0000-4000-8000-000000000001 -> /dancers/3f2c9a1e-0000-4000-8000-000000000001
OK   308 /london-gb/dancers/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike -> /dancers/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike
OK   308 /london-gb/teachers -> /city/london-gb/teachers
OK   308 /london-gb/teachers?utm_source=spike -> /city/london-gb/teachers?utm_source=spike
OK   308 /london-gb/teachers/3f2c9a1e-0000-4000-8000-000000000001 -> /teachers/3f2c9a1e-0000-4000-8000-000000000001
OK   308 /london-gb/teachers/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike -> /teachers/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike
OK   308 /london-gb/djs -> /djs
OK   308 /london-gb/djs?utm_source=spike -> /djs?utm_source=spike
OK   308 /london-gb/djs/3f2c9a1e-0000-4000-8000-000000000001 -> /djs/3f2c9a1e-0000-4000-8000-000000000001
OK   308 /london-gb/djs/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike -> /djs/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike
OK   308 /london-gb/vendors -> /vendors
OK   308 /london-gb/vendors?utm_source=spike -> /vendors?utm_source=spike
OK   308 /london-gb/vendors/3f2c9a1e-0000-4000-8000-000000000001 -> /vendors/3f2c9a1e-0000-4000-8000-000000000001
OK   308 /london-gb/vendors/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike -> /vendors/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike
OK   308 /london-gb/videographers -> /videographers
OK   308 /london-gb/videographers?utm_source=spike -> /videographers?utm_source=spike
OK   308 /london-gb/choreography -> /city/london-gb
OK   308 /london-gb/choreography?utm_source=spike -> /city/london-gb?utm_source=spike
OK   308 /london-gb/experience -> /festivals
OK   308 /london-gb/experience?utm_source=spike -> /festivals?utm_source=spike
OK   308 /experience -> /festivals
OK   308 /experience?utm_source=spike -> /festivals?utm_source=spike
OK   308 /london-gb/venues -> /venues
OK   308 /london-gb/venues?utm_source=spike -> /venues?utm_source=spike
OK   308 /london-gb/venues/3f2c9a1e-0000-4000-8000-000000000001 -> /venues/3f2c9a1e-0000-4000-8000-000000000001
OK   308 /london-gb/venues/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike -> /venues/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike
OK   308 /london-gb/organisers -> /organisers
OK   308 /london-gb/organisers?utm_source=spike -> /organisers?utm_source=spike
OK   308 /london-gb/organisers/3f2c9a1e-0000-4000-8000-000000000001 -> /organisers/3f2c9a1e-0000-4000-8000-000000000001
OK   308 /london-gb/organisers/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike -> /organisers/3f2c9a1e-0000-4000-8000-000000000001?utm_source=spike
OK   308 /london-gb/parties -> /city/london-gb/parties
OK   308 /london-gb/parties?utm_source=spike -> /city/london-gb/parties?utm_source=spike
OK   308 /london-gb/classes -> /city/london-gb/classes
OK   308 /london-gb/classes?utm_source=spike -> /city/london-gb/classes?utm_source=spike
OK   308 /london-gb/tonight -> /city/london-gb/tonight
OK   308 /london-gb/tonight?utm_source=spike -> /city/london-gb/tonight?utm_source=spike
OK   308 /london-gb/practice-partners -> /city/london-gb
OK   308 /london-gb/practice-partners?utm_source=spike -> /city/london-gb?utm_source=spike
OK   308 /london-gb/discounts -> /city/london-gb/discounts
OK   308 /london-gb/discounts?utm_source=spike -> /city/london-gb/discounts?utm_source=spike
OK   308 /choreography -> /
OK   308 /choreography?utm_source=spike -> /?utm_source=spike
OK   308 /practice-partners -> /
OK   308 /practice-partners?utm_source=spike -> /?utm_source=spike
OK   308 /city/london-gb/choreography -> /city/london-gb
OK   308 /city/london-gb/choreography?utm_source=spike -> /city/london-gb?utm_source=spike
OK   308 /city/london-gb/practice-partners -> /city/london-gb
OK   308 /city/london-gb/practice-partners?utm_source=spike -> /city/london-gb?utm_source=spike
OK   308 /faq -> /learn-bachata-london#faq
OK   308 /faq?utm_source=spike -> /learn-bachata-london?utm_source=spike#faq
OK   308 /london-bachata-guide -> /learn-bachata-london
OK   308 /london-bachata-guide?utm_source=spike -> /learn-bachata-london?utm_source=spike
OK   308 /bachata-parties-london -> /parties
OK   308 /bachata-parties-london?utm_source=spike -> /parties?utm_source=spike
OK   308 /bachata-london-sensual-parties -> /parties
OK   308 /bachata-london-sensual-parties?utm_source=spike -> /parties?utm_source=spike
OK   308 /bachata-london-dominican-parties -> /parties
OK   308 /bachata-london-dominican-parties?utm_source=spike -> /parties?utm_source=spike
OK   308 /cities -> /
OK   308 /cities?utm_source=spike -> /?utm_source=spike
OK   308 /city/london-gb/calendar -> /city/london-gb
OK   308 /city/london-gb/calendar?utm_source=spike -> /city/london-gb?utm_source=spike
OK   200 /city/london-gb (no vercel.json rule) layer=cached location=null
OK   200 /dancers (no vercel.json rule) layer=cached location=null
OK   308 /london-gb (no vercel.json rule) layer=cached location=/city/london-gb
OK   404 /LONDON-GB/x/dancers (no vercel.json rule) layer=cached location=null

32 rules, 68 rows, 0 failing
```
Header rules (same run): `/privacy` gets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy`, `Permissions-Policy` and `Cache-Tag: html`, exactly the 4 `vercel.json` rules.

## 2. Middleware / bots: PASS (real prod data)

`middleware.ts` is imported unchanged. `curl -A <UA> http://127.0.0.1:8788<path>`:
```
UA=WhatsApp            /city/london-gb                    -> 200 layer=middleware 1345 B og:title="Bachata in London"
UA=WhatsApp            /city/no-such-city-zz              -> 404 layer=cached robots=noindex (city miss -> next(), by design)
UA=WhatsApp            /teachers/00000000-...-000000000000 -> 404 layer=middleware robots=noindex 165 B
UA=Googlebot           /city/london-gb                    -> 200 layer=cached 190712 B (search bots get the SSR page, by design)
UA=Googlebot           /teachers/00000000-...             -> 404 layer=middleware robots=noindex
UA=iPhone Safari       /city/london-gb                    -> 200 layer=cached 191408 B
UA=iPhone Safari       /teachers/00000000-...             -> 200 layer=cached (SPA, as on Vercel)
```
20 real `dancer_profiles` ids as `/teachers/<id>` with a WhatsApp UA: **8 x 200 card, 12 x 404** (not
teachers). First card's headers, already mapped to Cloudflare names:
```
cache-control: public, s-maxage=300, stale-while-revalidate=600
cache-tag: teacher-<id>,html
cloudflare-cdn-cache-control: public, s-maxage=3600, stale-while-revalidate=86400
content-type: text/html; charset=utf-8
x-spike-path: middleware
og: description image image:alt image:height image:type image:width title type url
```

## 3. Host-separated cache: PASS by construction, cache NOT PROVEN

```
GET /?__host=www.bachatacalendar.co.uk        -> 307 /city/london-gb                 key=/__h/www.bachatacalendar.co.uk/        rendered=...531-a47906a2
GET /?__host=salsanight.bachatacalendar.co.uk -> 302 https://www.bachatacalendar.co.uk/ key=/__h/salsanight.bachatacalendar.co.uk/ rendered=...798-8c055464
GET /?__host=www.bachatacalendar.co.uk        -> 307 /city/london-gb                 key=/__h/www.bachatacalendar.co.uk/        rendered=...840-5b269552
GET /privacy?__host=www.bachatacalendar.co.uk        -> 200 key=/__h/www.bachatacalendar.co.uk/privacy        cloudflare-cdn-cache-control: public, s-maxage=3600, ... cache-tag: html
GET /privacy?__host=salsanight.bachatacalendar.co.uk -> 302 key=/__h/salsanight.bachatacalendar.co.uk/privacy cloudflare-cdn-cache-control: no-store
```
The same path on two hosts gives two different answers and two different cache-key paths, and `?__host=` is
stripped from the key. Every response reports `X-Spike-Has-Ctx-Cache: false`, and the render stamp changes
on every request: **Miniflare 4 / workerd 1.20261217.1 accept the `exports.*.cache` config but do not cache**
(no `purge`/`pathPrefixes` code exists in miniflare's dist). So a real HIT was never observed.

Never-cache rules, observed:
```
GET /privacy  Cookie: sb-<ref>-auth-token=x      -> x-spike-path: direct (gateway render, CachedApp never called)
GET /city/no-such-city-zz (app says no-store)     -> cache-control: no-store, cloudflare-cdn-cache-control: no-store
```
Also enforced in code, not exercised: any `Set-Cookie`, `private`, `Authorization`, non-GET/HEAD.

## 4. Purge by tag: NOT PROVEN (HIT->MISS); "never false success" PROVEN

```
$ curl -X POST -H "Authorization: Bearer spike-local-secret" -d '{"tags":["html"]}' http://127.0.0.1:8788/api/revalidate
HTTP/1.1 502 Bad Gateway   x-spike-path: cached
{"ok":false,"reason":"ctx.cache is undefined: Workers Cache is not enabled for this entrypoint","tags":["html"]}
$ curl -X POST -d '{"tags":["html"]}' http://127.0.0.1:8788/api/revalidate
{"ok":false,"reason":"unauthorized"}
```
`npx vitest run app/routes/api.revalidate`: **45 passed** (16 + 26 existing Vercel tests unchanged, plus 3
new: purge called with the tags and 200; failed purge 502; Workers runtime with no purge function 502 and the
Vercel purge never called).

To prove HIT -> MISS on the workers.dev deploy:
```
H=bc-spike-tmp.<account>.workers.dev
curl -sD- -o/dev/null "https://$H/privacy?__host=www.bachatacalendar.co.uk" | grep -i 'x-spike-rendered\|cf-cache-status'   # twice: same stamp = HIT
curl -X POST -H "Authorization: Bearer <secret>" -d '{"tags":["html"]}' https://$H/api/revalidate                      # expect 200
curl -sD- -o/dev/null "https://$H/privacy?__host=www.bachatacalendar.co.uk" | grep -i 'x-spike-rendered'                 # new stamp = MISS
```
and the host check: the same path with `?__host=salsanight.bachatacalendar.co.uk` must never repeat the www
stamp.

## 5. `/assets/*` immutable: PASS
```
GET /assets/entry.client-bCpFV4nH.js -> 200 cache-control: public, max-age=31536000, immutable
```

## Choices and known gaps
- Workers purge is a **hard** purge of every tag (`ctx.cache.purge`). Vercel soft-invalidates most tags;
  `CacheContext.invalidate` exists in the types and could restore that. The Cloudflare zone URL purge
  (`scheduleCloudflarePurge`) is skipped on Workers.
- Middleware responses (bot cards) are rendered in the uncached gateway, so their `Cache-Tag` and
  `s-maxage` have no effect on Workers yet.
- Unknown until deployed: whether the Workers Cache reads `Cloudflare-CDN-Cache-Control` and `Cache-Tag` from
  an entrypoint's response, varies on request cookies, or ever stores POST; and whether props are part of the
  key (the host-in-path design does not depend on that).
- Signed-in detection is the Supabase `sb-*auth*` cookie or `Authorization`. The site keeps sessions in
  localStorage today, so most signed-in page loads look anonymous. That is the same as Vercel's CDN, and safe
  because nothing personal is server-rendered without those headers.
- Redirect case sensitivity follows path-to-regexp's default (case-insensitive). `/LONDON-GB/x/dancers`
  correctly matches no rule. Mixed-case vercel.json behaviour was not compared against live Vercel.
- `tsc` was not run on `workers/*.ts`; the Vite build does not typecheck it.
- `X-Spike-*` headers, `?__host=` and `/__spike/og` are spike-only and must not ship.

## Verified on real data
- Shapes surveyed (read-only, counts only): 320 cities, 377 `dancer_profiles` (0 without slug); 20 real ids
  through the bot path (8 teachers with cards, 12 non-teachers with 404s); real `/city/london-gb` SSR (190 KB) and the legacy-city 308.
- Checks run: clean `npm ci`, the CF build, the 68-row redirect table, the bot UA matrix, the host-key check,
  the never-cache checks, the purge 502, `wrangler deploy --dry-run`, `vitest app/routes/api.revalidate` (45).
- NOT verified: a real Workers Cache HIT/MISS and purge (needs the workers.dev deploy); `npm run lint`,
  `pre-ship`, full unit and e2e suites; a 390x844 browser walk; Cloudflare docs (blocked).
