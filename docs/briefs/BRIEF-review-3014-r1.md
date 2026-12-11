# BRIEF review website#3014 (independent reviewer, read-only for app code)

Size: 1 files, 80 lines
Review PR #3014 (branch claude/city-home-1a) at head e7b3cc39224060b434acea520acf535fc3caa16e. Feature: switch HOME_ON_ROOT (default off) serves the London home page on `/`; switch off must behave exactly as today (307 to /city/london-gb, now with the query string kept); vercel.json 307 rule deleted. Hard tier: SSR/hydration, routing, cache headers.

Known and OUT of scope (do not block on them): on www the live `/` 307 comes from a Cloudflare rule ("Root to London (307)"), handled at switch-on; canonical on /city/london-gb, purge/warm of `/`, OG middleware for `/`, link sites, sitemap are slice 1b. The switch stays OFF until 1b.

Check: (1) switch off = same behaviour as today incl. query string, status, headers; (2) switch on: loader data shape, isHomeData/headers sniffing, root.tsx flag read (only www host, not event/organiser sub-addresses), CityProvider first render matches server (no hydration mismatch), no redirect loop; (3) do the new tests fail when the code is mutated (drop the event-host check; drop the root loader return; drop the query string)? Run them: `npx vitest run app/routes/index.homeOnRoot.test.tsx` and the other touched tests; run `npx tsc --noEmit -p .`. (4) the earlier failure in tests/seoSoft404Matrix.test.ts (bare `/` expectation) is fixed.

Write docs/review/3014-r1.md on branch claude/review-3014-r1 with exactly one line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`, a line `## Hard-tier: PASS` (or FAIL), the token `head e7b3cc39224060b434acea520acf535fc3caa16e`, findings with file:line and failing scenario, and an honest "Not verified". Never edit app code, never merge or approve.
