# BRIEF: check-seo sampler fix 1 (review BLOCK on PR #3008)

Size: 1 file, 30 lines
Brief-version: 1
Lane: normal (guard script only). Branch: claude/seo-check-sampler (existing PR #3008, push to it; do not open a new PR).

## What main lacks
- extends: the branch sampler gates short-address sampling on `!process.env.SEO_CHECK_BASE`, but the production workflow (.github/workflows/seo-check.yml, step "Run SEO guard") sets SEO_CHECK_BASE=https://www.bachatacalendar.co.uk, so prod never samples short-address events -- grep: shortAddress: !process.env.SEO_CHECK_BASE

## Files
- scripts/check-seo.mjs (use scripts/safe-edit.py)

## Build
1. Gate on the host not the env var: pass `{ shortAddress: !isPreviewHost(BASE) }` in sampleUrls() (isPreviewHost is already imported; BASE is defined before). Make the gate a small pure `shortAddressAllowed(base)` = !isPreviewHost(base).
2. Self-test: add cases pinning `shortAddressAllowed('https://www.bachatacalendar.co.uk')` true and a `https://x-abc.vercel.app` base false. Run them against the unfixed code first (they must fail).
3. Fix the header comment: short addresses get a budget of the SAME SIZE as /event/, not a shared one.
4. Delete docs/briefs/HANDOVER-seo-check-sampler.md from the branch (git rm); put the handover text in the PR body instead if needed.
5. Run `npm run check:seo:self-test`, check-script-conventions, check:mojibake. Run `SEO_CHECK_BASE=https://www.bachatacalendar.co.uk node scripts/check-seo.mjs` (set the env var exactly as the workflow does) and paste the line "Measured N/N pages ... event page(s) asserted" into your report. If the sandbox cannot reach the site, say so under Not verified.

## Not in scope
Any other file, floors, app code.

## Done
Pushed to claude/seo-check-sampler; last commit subject ends with [worker-done <ticket>].
