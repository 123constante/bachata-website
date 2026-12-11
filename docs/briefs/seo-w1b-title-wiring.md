# W1b: wire event SEO title + description into the event loader (switch off by default)

Brief-version: 2
Size: 3 files, about 200 lines (app/routes/event.tsx, app/lib/eventSeoText.ts nits, tests). Max 5 files / 400 lines.
Design: no visible screen change. Head tags only (title, meta description). Switch off = byte-identical head to today.
Branch: claude/seo-w1b-title-wiring (from origin/main).

## What main lacks
- Nothing in the loader calls the builders; the EVENT_SEO_TITLES switch does not exist yet -- grep: EVENT_SEO_TITLES

## Goal
Use the merged pure builders in `app/lib/eventSeoText.ts` (buildEventSeoTitle, cleanSeoDescription, buildEventFallbackDescription; read the file first, signatures are there) so event pages get title style C: `Name | Area, City | Bachata Calendar`, plus a cleaned description. The rules below are the whole spec. -- grep: buildEventSeoTitle
## Files
- app/routes/event.tsx (loader + meta + headers)
- app/lib/eventSeoText.ts (nits)
- app/lib/eventSeoText.test.ts and a new app/routes/event.seoTitle.test.ts

## Rules
1. New server switch env `EVENT_SEO_TITLES`, default OFF. Off: loader data and meta output are byte-identical to today (title `${name} — Bachata Calendar`, description as today). Read the env the same way the existing `EVENT_SUBDOMAIN_LINKS` switch is read in app/ (grep it; copy that pattern).
2. On: loader adds `seoTitle` and `seoDescription` to the returned data (only when on, so off adds no keys). `meta()` in app/routes/event.tsx (about lines 402-428) uses them for `<title>` and `<meta name="description">` ONLY. `og:title`, `og:description`, `og:image*`, `twitter:*`, canonical unchanged.
3. Area and country input: one extra anonymous read of `venues.neighbourhood` and `venues.country` for the event's venue, and `cities.country_code` keyed on the city; use the venue id and city id the snapshot already carries (`venueId`, `cityId`; see src/modules/event-page/types.ts). Festival (type "festival") uses its own rule inside buildEventSeoTitle (never area; country only abroad, not GB). Do this read only when the switch is on, in parallel with the existing prefetches.
4. Failed or timed-out read: still serve a title built without area (name + city if known), and make the response `Cache-Control: no-store` through the existing `headers()` function (see how legacyFallback / OG_LAYOUT_HEADER does it) so a degraded title is never cached at the edge.
5. Description: seoDescription = cleanSeoDescription(stored description) when it has text, else buildEventFallbackDescription(...). Pass the fallback through cleanSeoDescription too (review nit: fallback has no cap). Cap 155 chars.
6. Nits from website#3006 review to fix inside eventSeoText.ts here (small): (a) single unbroken word gives 156 chars: cut at 152 so max is 155; (b) after a cut never end in `......`: strip trailing dots before adding "..."; (c) do not split a surrogate pair at the cut; (d) area equal to city (case-insensitive) is not repeated. (e) The builders must run only on the server in this PR (loader); say in the PR body they must not be called from client code (regex lookbehind, Safari < 16.4). Each nit gets a test that fails on the unfixed code first.
7. Use `\u` escapes in test regexes; HTML entities in JSX. Do not touch BentoPage or FestivalDetail.

## Tests
Table tests (vitest): switch off = same meta as today; switch on with area; read failed = no-store and no area; festival abroad vs GB; no description = fallback; each nit. Run vitest on touched files, `npx tsc --noEmit -p .`, `npm run check:mojibake`.

## PR body
Fill "Verified on real data" (counts of event types and venues with neighbourhood: docs/review/3006-r1.md on branch claude/review-3006-r1). Delete the Phone QA section (no UI path). Do not turn the switch on anywhere (no Vercel env change).
