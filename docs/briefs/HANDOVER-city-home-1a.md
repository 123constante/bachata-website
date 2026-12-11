# Handover: city-home slice 1a (HOME_ON_ROOT, default off)

Branch `claude/city-home-1a`, brief `docs/briefs/BRIEF-city-home-1a.md` on `brief/city-home-1a`.
Ticket dt_774088f8c772.

## Done
- `src/lib/homeOnRoot.ts` (new): `HOME_ON_ROOT` server switch (`=== 'true'`), `london-gb` constant, and a client-side flag holder.
- `app/root.tsx`: the root loader returns `{ homeOnRoot: true }` only when the switch is on and the host is not an event or organiser host. Otherwise it returns `null`, as before. Root passes this flag to `CityProvider` as a prop and records it for the index `clientLoader`.
  - No env channel to the client existed before. The `EVENT_SUBDOMAIN_LINKS` and `EVENT_SEO_TITLES` flags are server-only.
  - The root loader data is the channel the brief named.
- `app/routes/index.tsx`:
  - The loader calls `homeLoader` with slug `london-gb` when the switch is on (www, apex or `*.vercel.app`). The event and organiser branches are unchanged.
  - `clientLoader` calls `serverLoader` when the switch is on.
  - `headers` uses home's headers when the response is tagged `home-feed` or carries `X-Home-Degraded`.
  - `meta` and the page component use home's versions when the loader data has `citySlug` and `seoEventLinks`.
- `app/routes/home.tsx`: `citySlug` is added to both payloads (healthy and degraded). `meta` reads `data.citySlug` first and falls back to `params.slug`. The transition key is now `loaderData.citySlug ?? params.slug`.
- `src/contexts/CityContext.tsx`: with the `homeOnRoot` prop set, `getCityFromPath('/')` returns `london-gb`. This applies to both the first render and the sync effect.
- `vercel.json`: the edge redirect for `/` is removed. The `/cities` redirect is untouched.
- Tests:
  - New file `app/routes/index.homeOnRoot.test.tsx` (10 tests): switch off gives the 307; switch on gives home data on www, apex and previews; event and organiser sub-addresses are unchanged; `headers` and `meta` pick the right versions; `clientLoader` works in both states; `CityProvider`'s first render is checked.
  - `app/lib/eventHostForward.test.ts` now asserts there is no `/` edge redirect.
  - `app/lib/eventSubdomain.test.ts` explicitly unsets `HOME_ON_ROOT` so it covers the off state.

## Evidence
- Unit tests: 5 files, 106/106 pass. Files: `index.homeOnRoot`, `eventSubdomain`, `eventHostForward`, `index.organiserSubdomain`, `homeLoaderDegrade`.
- `npx tsc --noEmit -p .` exits 0. `tsconfig.app.json` (after typegen) shows 0 errors in branch files.
- `npm run build` exits 0. `check:mojibake` is clean.
- Local SSR (production build, prod Supabase, read-only anon key, host `www.bachatacalendar.co.uk`):
  - Switch off, `curl -sI /`: `307`, `location: /city/london-gb`.
  - Switch on, `curl /`:
    - `200`
    - `vercel-cache-tag: home-feed,city-london-gb`
    - `vercel-cdn-cache-control: public, s-maxage=3600, stale-while-revalidate=...`
    - 64 `/event/` links, the same count as `/city/london-gb`
    - Same `<title>`. Canonical is still `/city/london-gb`, because canonical belongs to slice 1b.
- Browser walk at 390x844 against the local build:
  - With the switch on, `/` shows the London feed and hydrates with no React errors.
  - A router navigation to `/` stays on `/` when the switch is on, and lands on `/city/london-gb` when it is off.
  - The only console errors are local 404s for public images and blocked ArcGIS tiles.
- `npm run lint` fails, but only in unrelated files that were already failing:
  - onboarding-write-doors (organiser RPCs)
  - no-social-word
  - architecture `organiser_id` in organiser tests
  - rpc-typing
  - wallclock-brand
- One `/code-review` round (low effort): no findings.

## Not verified
- PR not opened. This run was told not to use `gh api`, and `gh pr` is refused in this environment. Open the PR from `claude/city-home-1a` using the body below.
- No CI checks have run on a PR. The Vercel preview URL is unknown (no `VERCEL_TOKEN` in use).
- Not tested on the prod or preview deploy with `HOME_ON_ROOT=true`. Not tested on a real phone.
- The lint failures listed above were not compared step by step against `main`. They are in files this diff does not touch.

## Next steps
1. Open the PR with the body below. Check that `check-pr-real-data-verified` and `check-pr-phone-qa` pass.
2. Set `HOME_ON_ROOT=true` on the Preview env and walk `/` on the preview at 390x844.
3. Slices 1b and 1c: canonical, sitemap, links, middleware, purge and CI probes. PR2: a 301 from `/city/london-gb` to `/`.

## PR body (ready to paste)

```
## Summary
HOME_ON_ROOT (default off): "/" on www / apex / *.vercel.app serves the London home page (200, same output, cache tags home-feed,city-london-gb, same empty-feed gate) instead of the 307 to /city/london-gb. Off = today's 307 (now from the index loader; the vercel.json edge redirect for "/" is removed so the switch can work). Event and organiser sub-addresses unchanged. The switch reaches the client via the root loader data (no existing env->client channel).

## Verified on real data
- Shapes surveyed: London home feed from prod Supabase (read-only anon key) through a local production SSR build: 64 event links, today/tomorrow groups, a cancelled event, updated badges; switch on vs off; www host; event-host and organiser-host branches via unit tests.
- Checks run: vitest 5 files 106/106; tsc --noEmit -p . exit 0; npm run build exit 0; check:mojibake clean; local SSR curl (off: 307 location /city/london-gb; on: 200, vercel-cache-tag home-feed,city-london-gb, 64 /event/ links, same title as /city/london-gb); one /code-review round, no findings.
- NOT verified: Vercel preview with HOME_ON_ROOT=true; CI checks on this PR; npm run lint fails only on links already failing in unrelated files (onboarding-write-doors, no-social-word, architecture, rpc-typing, wallclock-brand).

## Phone QA
- Sizes checked: 390x844 (Playwright, local production build)
- Walked: "/" with switch on (London feed renders, hydrates with no React errors); client nav to "/" with switch on (stays on "/") and off (lands on /city/london-gb).
- Not verified: real phone; Vercel preview; map tiles (ArcGIS blocked in sandbox).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAaerMnv1WqfFRkmyH
```

## 1a-fix (review of 9f187db)

- Done: `app/root.homeOnRootLoader.test.ts` pins the real root loader (flag on + www/apex/preview = true; event sub-address = null; flag off = null). Mutants run first: dropping the event-host check fails the event-host test; returning null fails the www test.
- Done: "/" 307 now keeps the query string (`/?utm_source=x` -> `/city/london-gb?utm_source=x`), server loader and clientLoader; test added in `index.homeOnRoot.test.tsx` (fails against the old redirect).
- Not verified: no live run; Cloudflare rule "Root to London (307)" still answers www "/" until it is off. tsc: 0 errors in app/root.tsx and app/routes/index.tsx. PR #3014 body not edited (gh pr edit unavailable here): owner to add the above to the Verified on real data block.
