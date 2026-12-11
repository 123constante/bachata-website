# BRIEF city-home 1a-fix2 (push onto the existing branch claude/city-home-1a, PR #3014)

Size: 4 files, about 120 lines
Independent review r1 of #3014 head e7b3cc39 = BLOCK. Full text: docs/review/3014-r1.md on branch claude/review-3014-r1 (read it first: `gh api repos/123constante/bachata-website/contents/docs/review/3014-r1.md?ref=claude/review-3014-r1`). Fix only these. No look change. Do not turn the switch on. Do not merge.

1. QUERY STRING in the client redirect. app/routes/index.tsx about line 97: `throw redirect(`/city/london-gb${window.location.search}`)` reads the page being left during a client navigation. Take the search from the loader argument: `new URL(request.url).search`. Add a test that FAILS when the line is mutated back to a bare `/city/london-gb` (reviewer mutation M4) and one for `/?utm=x` kept.
2. RED TEST app/lib/eventSubdomain.test.ts about line 494/507: the stub has no `request`/`search` so the result is `/city/london-gbundefined`. Pass a request in the test call so it expects `/city/london-gb`.
3. RED TEST tests/seoSoft404Matrix.test.ts line 158 "bare / -> /city/london-gb (temporary)": expected 307, got 200, because the harness answers `/` only from vercel.json and the PR deleted that rule. Add a harness branch that runs the app/routes/index.tsx loader for `/` (switch off = 307 to /city/london-gb), plus a second row for `/?utm_source=x` keeping the query.
4. PIN the Root wiring (review finding 3, M5): app/root.tsx lines about 246-247 and 303 read loader data, call noteHomeOnRoot, pass homeOnRoot to CityProvider. Add a test that fails when line 246 becomes `const homeOnRoot = false`.

Run before pushing: `npx vitest run app/lib/eventSubdomain.test.ts tests/seoSoft404Matrix.test.ts app/routes/index.homeOnRoot.test.tsx app/root.homeOnRootLoader.test.ts app/lib/eventHostForward.test.ts` all green, `npx tsc --noEmit -p .` exit 0. Prove each new test fails against the mutated code first and say so in the PR body.
Do NOT touch: cloudflarePurge.ts, canonical, middleware, sitemap (slice 1b). Push to claude/city-home-1a. Update the PR body "Verified on real data" block with an honest "Not verified".
