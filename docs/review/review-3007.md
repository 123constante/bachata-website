# Review PR #3007 r1, head d75a8af502052ead0c1316c22f6d3d0861697517

Branch `claude/seo-w1b-title-wiring` (2 commits on main af204ae). Files: `app/routes/event.tsx`, `app/lib/eventSeoText.ts`, `app/lib/eventSeoText.test.ts`, `app/routes/event.seoTitle.test.ts` (new), and `docs/briefs/seo-w1b-handover.md`.
Brief: `BRIEF-review-3007-r1.md` (blob 2bf10b4). I only reviewed the PR and did not change any app code.

## Verdict: PASS WITH NITS

## Hard-tier: PASS

The edge-cache paths are correct. A degraded geo read sets `X-Seo-Title: degraded`, and `headers()` then returns `Cache-Control: no-store`, so a title without its area is never cached under the event tag. The non-degraded and switch-off paths still go through `cacheHeaders(loaderHeaders)` exactly as before. The degraded branch comes after the `legacy-fallback` branch, which is also no-store, and before the `tall` branches. It keeps `X-OG-Tall` when present.

## Brief checklist

| # | Check | Result |
|---|---|---|
| 1 | Switch off: no seo keys, meta byte-identical | OK. When `seoOn` is false, the 5th `Promise.all` slot is `Promise.resolve(null)`, `seoHead` is `null`, so `...(null ?? {})` adds no keys and no header is set. `meta` uses `data?.seoTitle \|\| <old>`, which gives the old strings when the key is undefined. Test `off (no seo keys)` pins the old title and description. |
| 2 | Switch on: only title and description change | OK. Only `meta[0].title` and `name=description` read the seo values. og:title, og:description and canonical are unchanged, and a test asserts this. |
| 3 | Geo read: 1500 ms, degraded header, no-store, no unhandled rejection, no write, anon only | OK. `SEO_GEO_BUDGET_MS = 1500`, using `Promise.race` against a timer. The timer is cleared in `finally`. `Promise.race` attaches a handler to `read`, so a late rejection is handled. Sync throws go to `catch`, which returns `miss`. Error, timeout or throw gives `ok:false`, a title with no area, and the degraded header, which then gives no-store. The client is `src/integrations/supabase/client.ts` (publishable/anon key). It does 2 SELECTs and no writes. Prod grants (read-only check): anon has SELECT on `venues.id/neighbourhood/country` and `cities.id/country_code`. `cities` RLS is "Public read: true". `venues` RLS `venues_anon_read` is conditional, so a venue anon cannot see returns `data:null, error:null`, which gives `ok:true` and no area. That is correct: it is not degraded, so it is cacheable. |
| 4 | Builders server-only | OK, **verified in the build output**. `react-router build` at head d75a8af gives 0 client `.js` files containing `(?<!`, the fallback text "Dates, line-up and tickets", or `neighbourhood, country`. The client `event-*.js` exports only `default, meta, shouldRevalidate`. The server build contains the builders. `event-night.tsx` imports `loader/meta/headers` from `./event` and the client is still clean. The header comment in `eventSeoText.ts` now says SERVER ONLY and gives the reason. |
| 5 | W1a nits fixed and tested | OK for nits 1-4 from `3006-r1.md`: cap at 155 (`DESC_CUT=152`), `.` added to the strip class (no `......`), a surrogate pair is never split, and area equal to city is not repeated. Nit 5, the fallback length cap, is handled by `buildEventSeoHead` passing the fallback through `cleanSeoDescription`. Nit 6 (lookbehind) is handled by keeping the builders server-only (see 4). Nits 7-8 are cosmetic and still open, as the W1a review allowed. |
| 6 | Tests fail on old builders; vitest; tsc | OK. See below. |

## What I ran (at head d75a8af, in a worktree)

- `npx vitest run app/lib/eventSeoText.test.ts app/routes/event.seoTitle.test.ts`: **58/58 pass** (51 + 7).
- **Old builders:** I swapped in main's `eventSeoText.ts` and appended only `buildEventSeoHead`. 5 of the 6 new "W1b nits" cases fail. The surrogate case `(151)` passes on old code too; its sibling `(152)` fails, so the cut is still pinned.
- **Route mutations, all killed (1 fail each):**
  - `meta` title ignoring `seoTitle`
  - `headers()` degraded branch disabled
  - `fetchSeoGeo` ignoring `.error`
- `npx tsc --noEmit -p .`: 0 errors. `react-router typegen && tsc -p tsconfig.app.json --noEmit`: 0 errors.
- `react-router build`: exit 0. I grepped the client bundle (see 4).

## Findings (nits, none blocking)

1. **`event.tsx` (seoHead `city:`): the fallback `snap.event.citySlug` is a slug.** When the snapshot has no city name, the title could read `Night | london | Bachata Calendar`. This is rare, because `locationDefault.city.name` is normally present. Fix: title-case the slug or drop the fallback.
2. **Cache staleness of the area:** a geo-ok page is cached under the event tag. An edit to `venues.neighbourhood` does not purge it (the same class as venue-name staleness today), so a new area appears only after the TTL or the next event purge. Turning `EVENT_SEO_TITLES` on also leaves cached pages on the old titles until the TTL or a purge. This is an ops note for the switch-on step and needs no code change.
3. **The test name "never ends in more than three dots"** builds its input with U+2026. That only works because NFKC turns it into `...` first, which is correct but not obvious. A comment would help the next reader.
4. **`fetchSeoGeo` returns `ok:true` when there is no venue and no city.** That is correct (nothing to read means not degraded), but no test covers it.
5. **`docs/briefs/seo-w1b-handover.md`** is a working doc that lands on main with the PR. This is harmless if that is the house pattern.

## Not verified

- I did not do a live preview, did not run the loader against the real DB with the switch on, and did not do a 390x844 walk. The change is head-only and has no visible UI.
- I did not survey `description` text in prod for markdown, URL or U+2026 shapes.
- I did not check PR CI status: `gh` is not allowed in this run.
- I did not run the full unit suite, lint or `pre-ship`. I ran only the two test files, tsc and the build.
- Pages already in the edge cache when the switch flips: not exercised.
