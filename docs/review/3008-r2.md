# Review PR #3008 r2, head b0c4cb224ae9139b7aeb86ce469a8ad51f7debae

PR #3008 (branch `claude/seo-check-sampler`): check-seo sampler for short-address events, round 2.
Reviewed head b0c4cb224ae9139b7aeb86ce469a8ad51f7debae against origin/main a6ad8fd.
Scope: `scripts/check-seo.mjs` only. Review only; no app code changed.

## Verdict: PASS WITH NITS

## Hard-tier: PASS

Hard-tier reasoning: no floor or `MIN_*` constant is touched by the diff. A short-address
sample counts toward the event floors only when `checkPage` actually fetched and measured it,
so the floors stay fail-closed. The r1 blocker (prod never sampled short addresses) is fixed.

## Findings

### F1 (r1 BLOCKER): fixed
`sampleUrls()` now passes `{ shortAddress: shortAddressAllowed(BASE) }`, and
`shortAddressAllowed(base)` is `!isPreviewHost(base)` (host matches `\.vercel\.app$`).
`BASE` is a module-scope const (line 59), set before `sampleUrls` runs.
- `https://www.bachatacalendar.co.uk` (the prod job's `SEO_CHECK_BASE` in seo-check.yml:93) gives true, so short addresses are sampled.
- `https://bachatacalendar.co.uk` gives true.
- `https://x-abc.vercel.app` and `https://bachata-website-git-x.vercel.app` give false, so they are not sampled (the preview job sets `SEO_CHECK_BASE` to the preview URL, seo-check.yml:197).

### F2 (r1 nit): fixed
The header comment now says short addresses get "a budget of the SAME SIZE as
PREFIX_SAMPLE['/event/'] (not a shared one)". That matches the loop.

### N1 (nit, new): stale wording at the call site
The comment above the `parseSitemapSample` call in `sampleUrls()` still opens with
"SEO_CHECK_BASE (preview) mode:". The gate is now the host, not the env var (the prod run
sets SEO_CHECK_BASE too). Suggested wording: "Preview (*.vercel.app) base: ...". This is
cosmetic and the code is right.

### N2 (r1 F3, carried over, not new)
In preview mode the event floors still depend on the preview sitemap emitting `/event/` locs.
This is the same as on main and outside this PR's scope.

## Checklist (brief items)
1. F1 fixed: see above. Probed `isPreviewHost` from `scripts/lib/previewProbe.mjs` directly for the four bases listed. OK.
2. Self-test on head: **PASS, 98 cases**. Mutation check: I replaced `shortAddressAllowed`'s body with
   the previous head's rule (`return !process.env.SEO_CHECK_BASE;`, which was 6bd3c00 line 311) and ran it with
   `SEO_CHECK_BASE=https://www.bachatacalendar.co.uk`. Result: `FAIL short-address gate: prod host allowed,
   vercel.app preview host not` (1 of 98). The new case does catch the r1 bug. I reverted the mutation.
3. `git diff --stat origin/main...b0c4cb2` shows only `scripts/check-seo.mjs` (64+/4-). The HANDOVER doc is gone. OK.
4. No floor weakened: the diff adds no change to the floor code, `MIN_*` or `PREFIX_SAMPLE`.
   `node scripts/check-script-conventions.mjs` passed ("84 known violation(s) still owed", the existing allowlist).

## Not verified
- A live `npm run check:seo` against production (this worker made no live site run).
- PR #3008's CI checks per job (gh is not available to this worker).
