# BRIEF: independent review of PR #3008, round 2 (check-seo sampler)

Size: 1 file, 30 lines
Brief-version: 1
Lane: careful. Review only, change no app code. Reviewer model differs from builder (sonnet).

## What main lacks
- extends: scripts/check-seo.mjs samples no short-address events -- grep: shortAddressAllowed

## Files
- scripts/check-seo.mjs

## Review
Round 1 (docs/review/review-3008.md on origin/claude/review-3008) BLOCKed: F1 gate was `!process.env.SEO_CHECK_BASE`, off in prod. Head b0c4cb224ae9139b7aeb86ce469a8ad51f7debae now gates on `shortAddressAllowed(BASE)` = !isPreviewHost(BASE). Check:
1. F1 fixed: with SEO_CHECK_BASE=https://www.bachatacalendar.co.uk short addresses are sampled; with a *.vercel.app base they are not. BASE is defined before sampleUrls runs.
2. F2 comment fixed. Self-test passes (98 cases); the new gate case fails on the previous head.
3. HANDOVER doc removed from the PR (diff origin/main...head shows only scripts/check-seo.mjs).
4. No floor weakened. Run: node scripts/check-seo.mjs --self-test; node scripts/check-script-conventions.mjs.

## Required output
Write the review to docs/review/review-3008-r2.md on branch claude/review-3008-r2 (from main).
The file must name "PR #3008" and, in the first 10 lines, the literal text `head <40-char sha>` (origin/claude/seo-check-sampler at review time), list findings, and contain on their own lines EXACTLY:
  ## Verdict: PASS            (or: ## Verdict: PASS WITH NITS | ## Verdict: BLOCK)
  ## Hard-tier: PASS          (or: ## Hard-tier: FAIL with reason)
Push once. Last commit subject ends with [worker-done <ticket>].
