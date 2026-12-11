# BRIEF: www /festival/<slug|uuid> answers one 301 to the festival's short address (Website)

Size: 4 files, 200 lines
Design: no screen change (server redirect only). Owner "build this: Pro" 2026-12-10 covers the SEO job; plan plans/FEATURE-event-titles-data.md decision 9 and done sentence 6.
Brief-version: 1
Lane: careful (routing). Branch: claude/seo-festival-301. No switch of its own: the redirect rides the existing EVENT_SUBDOMAIN_LINKS switch (eventSubdomainLinksEnabled), so OFF = behaviour exactly as today.

## What main lacks
- app/routes/festival.tsx loader: www `/festival/<slug>` and `/festival/<uuid>` return 200 (or a uuid->slug 301 via redirectUuidToSlug), with their own title and "real address", while `/event/<slug>` already 301s to `https://<slug>.bachatacalendar.co.uk/` (app/routes/event.tsx block "D2a", ~lines 230-241). Two addresses claim to be the real one for a festival.

## Build
1. In app/routes/festival.tsx loader, AFTER the hidden-series 404/410 check and BEFORE `redirectUuidToSlug(ref, request, "/festival")`: if the request host is www/apex (`isWwwOrApexHost`, host read exactly as event.tsx does: x-forwarded-host, then host, then URL host), `eventSubdomainLinksEnabled()` is true, and the resolved slug passes `isSubdomainLabel`, throw `redirect(`${eventSubdomainOrigin(slug)}/${subdomainRedirectQuery(...)}`, 301)`. UUID and slug entries both end in ONE hop (no uuid->slug->subdomain chain). Reuse the same helpers and query preservation as event.tsx; do not copy-paste a second variant: extract a tiny shared helper in app/lib if it removes duplication, keep event.tsx behaviour byte-identical.
2. Switch OFF, *.vercel.app hosts, subdomain hosts, and a slug that is not a valid label: unchanged (today's flow incl. redirectUuidToSlug).
3. Check what `ref` from `resolveEntityInLoader` carries (id, slug). If the slug is missing for a uuid request, resolve it the way event.tsx does (resolvePublicEventRef) rather than skipping the redirect.
4. Cache: the 301 must be cacheable and tagged like the other festival responses (app/cacheTags.ts stampFestival, app/edgeCacheControl.ts). Read how event.tsx's 301 is cached and match it. Note in the PR body: the switch-on step must purge the festival tag so no stale 200 stays cached.
5. In-app links to `/festival/<uuid>` (src/modules/home-map/cards/cards.tsx:627,665, mapTypes.ts:126, useMapList.ts:202, src/lib/searchRpc.ts:239,251, src/components/search/DiscoveryPanel.tsx:87, src/components/search/explore/exploreFilters.ts:193): they must keep working client-side after the 301 lands (a cross-origin redirect leaves the router). Check how a client navigation to a framework route that throws a cross-origin redirect behaves. If a row already carries the slug, link to the short address through the existing helper (absoluteEventHref / eventHref in src/lib); otherwise leave the link and say so in the PR body. Do not add network reads to cards.
6. Tests: loader tests (redirect on, off, uuid, slug, vercel.app host, subdomain host, invalid label, hidden festival still 404/410, query string kept incl. occurrenceId); update pinned tests that assert the old festival 200 on www (grep `ticketFestivalPage.matrix.test.tsx`, `ssr-shape.spec.ts`, `eventSubdomain.test.ts`). Run new cases against unchanged code first: they must fail.

## Not in scope
Titles (W1 done), switch-on, sitemap, any save or money path.

## Done
PR with green checks, the applicable `npm run pre-ship` pieces, PR body with a "Verified on real data" block (110 public festival slugs, all valid labels; `SEO_CHECK_BASE=https://www.bachatacalendar.co.uk npm run check:seo`) and an honest "Not verified" (needs switch-on). No Phone QA section.
