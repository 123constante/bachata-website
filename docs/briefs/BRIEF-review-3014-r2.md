# BRIEF independent review r2 of PR #3014 (website), head 62bea8a80e228e9b79c6c3637d52407bb39be75d

Size: 1 files, 60 lines
You are a read-only reviewer. Do NOT edit app code. Push only your review doc to your branch claude/review-3014-r2 (path: docs/review/3014-r2.md). Verdict line: PASS or BLOCK, plus "Hard-tier: PASS|FAIL".
Context: r1 (docs/review/3014-r1.md on branch claude/review-3014-r1, read it first) BLOCKED head e7b3cc39 for: (1) two red tests (app/lib/eventSubdomain.test.ts ~507, tests/seoSoft404Matrix.test.ts ~158); (2) clientLoader in app/routes/index.tsx read window.location.search instead of the request URL; (3) app/root.tsx homeOnRoot wiring unpinned. Fix is on claude/city-home-1a at 62bea8a.
Check by running code (fetch claude/city-home-1a; npm ci --ignore-scripts):
- Each r1 finding is fixed. Run vitest on app/lib/eventSubdomain.test.ts tests/seoSoft404Matrix.test.ts app/routes/index.homeOnRoot.test.tsx app/root.homeOnRootLoader.test.ts app/lib/eventHostForward.test.ts; and npx tsc --noEmit -p .
- Mutation-prove the new tests: (a) clientLoader back to bare `/city/london-gb` or window.location.search -> a test must fail; (b) app/root.tsx homeOnRoot forced false -> a test must fail; (c) matrix rows for `/` and `/?utm_source=x` fail when the index loader redirect is removed.
- Switch OFF behaves exactly as before for server 307 and client navigation (query of the TARGET link kept, query of the page left never copied).
- Any new regression in the diff against origin/main.
Report in the doc: verdict, findings, mutation table, checks run, Not verified. Slice 1b scope (canonical, purge, OG middleware, sitemap, links) is out of scope.
