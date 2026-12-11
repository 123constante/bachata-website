# BRIEF: independent review of PR #3007 (SEO W1b title wiring)

Size: 1 file, 60 lines
Brief-version: 1
Lane: careful. Review only, change no app code. Reviewer model differs from builder (sonnet).

## What main lacks
- extends: main has buildEventSeoHead in app/lib/eventSeoText.ts (W1a, #3006) but app/routes/event.tsx does not use it -- grep: seoTitle in app/routes/event.tsx
- extends: no test pins loader seo keys behind EVENT_SEO_TITLES -- grep: event.seoTitle.test

## Files
- app/routes/event.tsx
- app/lib/eventSeoText.ts
- app/lib/eventSeoText.test.ts
- app/routes/event.seoTitle.test.ts

## Review
PR #3007 branch claude/seo-w1b-title-wiring wires buildEventSeoHead into the /event loader behind server env EVENT_SEO_TITLES (default off). Read plans-style spec: title style C "Name | Area, City | Bachata Calendar". Check:
1. Switch off: loader data has no seo keys, meta byte-identical to before.
2. Switch on: meta uses seoTitle/seoDescription for title and description only.
3. Geo read (venues.neighbourhood/country, cities.country_code): 1500 ms timeout, failure gives title without area, X-Seo-Title: degraded header, headers() Cache-Control no-store. No unhandled rejection; no write; anon read only.
4. Builders server-only (regex lookbehind, Safari < 16.4): never imported from client code.
5. Nits from the W1a review (docs/review/3006-r1.md) fixed and tested.
6. Tests fail on old builders; run vitest on the two test files; run npx tsc --noEmit for touched files.
Hard-tier relevant: SEO output cached at edge (event tag). Say if a cache or no-store path is wrong.

## Required output
Write the review to docs/review/review-3007.md on branch claude/review-3007 (from main).
The file must:
- name "PR #3007" and, in the first 10 lines, the literal text `head <40-char sha>` (sha of origin/claude/seo-w1b-title-wiring at review time)
- list findings
- contain, on its own lines, EXACTLY:
  ## Verdict: PASS            (or: ## Verdict: PASS WITH NITS | ## Verdict: BLOCK)
  ## Hard-tier: PASS          (or: ## Hard-tier: FAIL with reason)
Push once. Last commit subject ends with [worker-done <ticket>].
