# HANDOVER: check-seo sampler for short-address events

Branch `claude/seo-check-sampler`. Only `scripts/check-seo.mjs` changed. Sampled
short-address events are FULL URLs in the sample list; `isEventSample` is the one
rule used by sampler and main; `checkPage` takes a full URL as-is. Preview mode
(SEO_CHECK_BASE set) skips short-address samples.

## Open: no PR yet
The cloud worker may not run `gh pr`/`gh api`. Open the PR from this branch with the body below.

## Verified on real data
- Shapes surveyed: live sitemap per brief: 0 `/event/` locs, 159 `<loc>` on `https://<slug>.bachatacalendar.co.uk/`. Not re-surveyed here (sandbox proxy blocks the site).
- Checks run: `npm run check:seo:self-test` 97/97 (new short-address cases fail on unchanged code first); check-script-conventions green; check:mojibake green.
- NOT verified: `npm run check:seo` against production (fetch failed from the sandbox, measured 0/12); tsc not run (.mjs-only change).

## Not verified
Production run, PR checks, preview. tsc not run.
