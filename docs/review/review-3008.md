# Review PR #3008 r1, head 6bd3c005d3f96016fc4750974374e36211658ba4

PR #3008 (branch `claude/seo-check-sampler`): check-seo sampler for short-address events.
Reviewed head 6bd3c005d3f96016fc4750974374e36211658ba4 against origin/main a6ad8fd.
Scope: `scripts/check-seo.mjs` (+ a handover doc). Review only; no app code changed.

## Verdict: BLOCK

## Hard-tier: PASS

Hard-tier reasoning: no floor can now pass while measuring nothing. A short-address
sample counts toward `eventsAsserted` only when `checkPage` actually fetched it
(`measured: true`) and ran `auditHtml(..., { isEvent: true })`, so the floors stay
fail-closed. The blocker below makes the guard stay RED in production, not a
false green.

## Findings

### F1 (BLOCKER) Production runs never sample short-address events
`sampleUrls()` passes `{ shortAddress: !process.env.SEO_CHECK_BASE }`. The
production job in `.github/workflows/seo-check.yml` (step "Run SEO guard", line 93)
sets `SEO_CHECK_BASE: https://www.bachatacalendar.co.uk` explicitly. So on the
scheduled, dispatch and post-deploy prod runs `shortAddress` is `false`, which is
the same behaviour as main. With 0 `/event/` locs in the live sitemap, `eventsAsserted`
stays 0 and the event floors stay red. The PR does not do its job where it matters.
The self-test passes because it calls `parseSitemapSample` directly with the default
`shortAddress = true`; nothing covers the env gate.
Fix: gate on the host, not on whether the env var is present:
`{ shortAddress: !isPreviewHost(BASE) }`. `isPreviewHost` is already imported and is
the rule `checkPage` uses. Add a self-test case that pins the gate (for example, a
small pure `shortAddressAllowed(base)` that is true for the www base and false for a
`*.vercel.app` base).

### F2 (nit) The budget is not shared; it is a second budget of the same size
The header comment (line ~26) says both forms "spend the same PREFIX_SAMPLE['/event/']
budget". The code gives short addresses their OWN `PREFIX_SAMPLE['/event/']` slots
on top of any `/event/` locs, so up to 8 event pages can be sampled. That is harmless
(the floors are unchanged, and there are 0 `/event/` locs live), but the comment should
say "a budget of the same size", or the loop should take only
`PREFIX_SAMPLE['/event/'] - <event paths already taken>`. The inline comment at the
loop ("in addition to any /event/ locs") is accurate; the two comments disagree.

### F3 (nit) Preview floors depend on the preview sitemap emitting /event/ locs
In preview mode short addresses are correctly skipped (those hosts are prod-only). If the
preview build emits short-address locs only (the same code as prod with the subdomain
flag on), the preview event floor is unsatisfiable. That is not new (main behaves the same),
but the comment "the floors ride on /event/" assumes a supply this review did not verify.

## Checklist (brief items)
1. `isShortAddressUrl`: `/^https:\/\/([a-z0-9]+)\.bachatacalendar\.co\.uk\/?$/` accepts only
   the root path with an optional trailing slash. Labels are `[a-z0-9]+`, which matches the
   server's `LABEL_RE` in `app/lib/eventSubdomain.ts`. `RESERVED_LABELS` (kept in parity by an
   existing self-test case) and `zztest` are excluded. Also excludes http, ports, query and
   fragment, and other paths. OK.
2. Samples are kept as full URLs. `checkPage` uses `/^https:\/\//.test(path) ? path : BASE+path`.
   `isEventSample` is the one rule, used by `main()`'s `isEvent`; the sampler uses
   `isShortAddressUrl`, which is what `isEventSample` delegates to. `auditHtml` uses `path` only
   for the `path !== '/'` generic-title check, and a full URL is never `'/'`. OK.
3. Preview skip: the intent is right, but the gate is wrong (F1). It also turns off prod.
4. Floors and `MIN_*` constants are unchanged; no assertion was weakened. The budget is not
   strictly shared (F2).
5. `node scripts/check-seo.mjs --self-test` on the PR: **PASS, 97 cases** (all 4 new
   short-address cases ok). On main's script: 93 cases PASS. The 4 new cases cannot run against
   main because they reference `isShortAddressUrl`, `isEventSample` and the `shortAddress`
   option, none of which exist there, so on unchanged code they fail by construction (a
   ReferenceError, or `[]` for the option case).
6. `node scripts/check-script-conventions.mjs` with the PR's script in place: passed
   ("84 known violation(s) still owed", the existing allowlist).

## Not verified
- A live `npm run check:seo` against production (no network to the site from this sandbox).
- The preview sitemap's real `/event/` supply (F3).
- PR #3008's CI checks (gh is not available to this worker).
