# BRIEF: independent review of PR #3008 (check-seo sampler for short-address events)

Size: 1 file, 60 lines
Brief-version: 1
Lane: careful. Review only, change no app code. Reviewer model differs from builder (sonnet).

## What main lacks
- extends: scripts/check-seo.mjs samples events only from /event/ locs; the live sitemap lists events only as https://<slug>.bachatacalendar.co.uk/ -- grep: isShortAddressUrl

## Files
- scripts/check-seo.mjs

## Review
PR #3008 branch claude/seo-check-sampler adds short-address event sampling. Check:
1. isShortAddressUrl: only https://<slug>.bachatacalendar.co.uk/ with optional trailing slash; reserved labels and zztest never sampled.
2. Sampled as full URLs; checkPage takes a full URL as is; isEventSample used by sampler and main (one rule).
3. SEO_CHECK_BASE (preview) mode skips short-address samples; floors still satisfiable on /event/.
4. Budget shared with PREFIX_SAMPLE['/event/']; floors unchanged; no weakening of any assertion.
5. Run: node scripts/check-seo.mjs --self-test (97 cases) and say if new cases fail on main's script.
6. Script conventions: node scripts/check-script-conventions.mjs.
Hard-tier relevant: a CI guard. Say if a floor could now pass while measuring nothing.

## Required output
Write the review to docs/review/review-3008.md on branch claude/review-3008 (from main).
The file must:
- name "PR #3008" and, in the first 10 lines, the literal text `head <40-char sha>` (sha of origin/claude/seo-check-sampler at review time; now 6bd3c005d3f96016fc4750974374e36211658ba4)
- list findings
- contain, on its own lines, EXACTLY:
  ## Verdict: PASS            (or: ## Verdict: PASS WITH NITS | ## Verdict: BLOCK)
  ## Hard-tier: PASS          (or: ## Hard-tier: FAIL with reason)
Push once. Last commit subject ends with [worker-done <ticket>].
