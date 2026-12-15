## Summary
- City-home 2 (brief `docs/briefs/BRIEF-city-home-2-301.md` on `brief/city-home-2-301`): new server env switch `LONDON_301` (default OFF). With `LONDON_301=true` AND `HOME_ON_ROOT=true`, the bare `/city/london-gb` on www / apex / `*.vercel.app` answers **301 -> "/"** (query kept). Sub-pages (`/parties`, `/map`), other cities and event hosts are untouched.
- `homeServedOnRoot()` = HOME_ON_ROOT || LONDON_301, used by the "/" loader and the root loader (so the clientLoader agrees): "/" can never 307 back to a URL a browser cached a 301 for. **Rollback = `LONDON_301=false` ONLY; never set HOME_ON_ROOT=false once the 301 was live** (comment at `homeOnRootEnabled`, handover).
- Also on `homeServedOnRoot` (beyond the brief's two call sites, for server/client agreement in the rollback state): `src/lib/cityPath.ts` server branch and `home.tsx` meta server fallback. Otherwise with LONDON_301 on / HOME_ON_ROOT off the SSR links say `/city/london-gb` while the client says `/` (hydration mismatch).
- `vercel.json` `/cities` -> `/` (still permanent).
- 301 is a plain `redirect(..., 301)`, like the event/festival 301s: no cache tag, not tagged home-feed. `cloudflarePurge.ts` unchanged.
- Client `.data`: react-router 7 `getNormalizedPath` strips `.data` and `_routes` before loaders run, so the loader sees `/city/london-gb` and the single-fetch redirect fires on SPA links too; "/" then loads via the index clientLoader -> serverLoader (root said homeOnRoot).
- Neither switch turned on. Cloudflare and CI probes untouched.

## Verified on real data
- Shapes surveyed: none needed: routing only, no query or data-shape change (no Supabase read; the sandbox could not reach the Supabase host, DNS ENOTFOUND, so pages did not render data locally).
- Checks run: `app/routes/home.london301.test.ts` (18 rows: all four switch combinations, query kept, case/trailing slash, sub-pages, other city, event host, apex/preview hosts, "/"-via-index never redirects, loop check max 2 hops), root loader rollback row, `tests/siteStructureS2d2.test.ts` updated for `/cities -> /`; `npm run typecheck` 0 errors; `npx tsc --noEmit -p .` 0 errors; `npm run check:mojibake` clean; `npx vitest run app tests/siteStructure src/lib` 278 files / 6225 tests pass; full `npm run test:unit` hit the 590 s sandbox cap before its summary; failures seen there are live-DB contract tests (no DB network here), not routing; local dev server (`HOME_ON_ROOT=true LONDON_301=true`): `/city/london-gb` 301 `/`, `?utm_source=x&occurrenceId=1` kept, `/City/London-GB/` 301 `/`, `/city/london-gb.data` -> `SingleFetchRedirect` `/` status 301; `npm run lint`: 6 links red, the same 6 are red on `main` (check:onboarding-write-doors, check:no-social-word, lint:architecture, check:rpc-typing, check:wallclock-brand, check:journey-grid), none in touched files.
- NOT verified: the 301 on a real Vercel deploy with the switch on (needs owner env change; then `curl -IL https://www.bachatacalendar.co.uk/city/london-gb?utm_source=x` -> 301 `/?utm_source=x` -> 200); check-doc-weight / check-lighthouse / perf-ab / preview-shots following the 301 not run (they run with the switch off here, where nothing changes); GitHub PR checks not read (gh api not used per run rules).

## Phone QA
- Sizes checked: 390x844 (Playwright, local dev server, both switches on)
- Walked: /city/london-gb?utm_source=x -> one 301 hop -> /?utm_source=x, no loop; page body not checked (no DB in sandbox, "/" rendered the SSR error page there)
- Not verified: Vercel preview with switches on (switches are off on previews), real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEdVc5UqgupN6BBhey
