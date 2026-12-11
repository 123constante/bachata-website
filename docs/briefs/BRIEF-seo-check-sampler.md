# BRIEF: check-seo sampler must find events at short addresses (Website)

Size: 2 files, 120 lines
Brief-version: 1
Lane: normal (guard script only, no app code, no saves, no money). Branch: claude/seo-check-sampler. Owner "build this: Pro" 2026-12-10 covers the SEO job.

## What main lacks
- extends: scripts/check-seo.mjs parseSitemapSample only samples paths starting `/event/`, but the live sitemap (https://www.bachatacalendar.co.uk/sitemap.xml) has 0 `/event/` entries and 159 `<loc>` on `https://<slug>.bachatacalendar.co.uk/`; so `npm run check:seo` against production reds the event floors -- grep: parseSitemapSample
- extends: no test or self-test case covers a short-address event `<loc>` -- grep: short-address sample

## Files
- scripts/check-seo.mjs (73 KB: use scripts/safe-edit.py; read the header comment lines 1-50 and the floors lines 160-210 first; grep then read slices)
- scripts/check-seo.test.mjs or the existing self-test block in check-seo.mjs (`--self-test`): add the cases there

## Build
1. Sitemap `<loc>` whose host is `<slug>.bachatacalendar.co.uk` with slug NOT in {www, admin, docs, zztest, and any other reserved host the script already names} and path `/` is an EVENT short-address page. Sample up to the same budget as `/event/` (PREFIX_SAMPLE['/event/'], now 4) from these, in addition to any `/event/` locs.
2. checkPage fetches `${BASE}${path}`. Short-address pages need the FULL url. Keep the existing path flow for everything else; add an explicit url form (e.g. sampled items as {url, path, isEvent}) so isEvent is true for short-address events (it is derived from `path.startsWith('/event/')` at ~line 611 today; change that to use the sample item). Base-override mode (SEO_CHECK_BASE preview): short-address hosts do not exist on previews, so skip those samples there and keep the floors fed by `/event/` samples as today.
3. Keep every floor and its meaning; only the supply changes. Update the header comment that says events are sampled from `/event/` and the canary that pairs the floors.
4. Self-test: sitemap text with 5 short-address locs + 1 zztest + 1 www `/event/x` gives 4+ event samples, zztest never sampled, reserved hosts never sampled, duplicates deduped. Run new cases against unchanged code first (they must fail).
5. HTML entities in JSX not relevant (script). Run `npm run check:seo:self-test`, `npm run lint` chain pieces for scripts (check-script-conventions), and `npm run check:seo` against production; paste the result into the PR body.

## Not in scope
App code, sitemap route, other guards.

## Done
PR with green checks, `npm run check:seo` green against production or an honest list of remaining reds, PR body "Verified on real data" block (Shapes surveyed: the sitemap host/path counts above). No Phone QA section (script-only PR).
