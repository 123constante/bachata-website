# Handover: hunt-w3-search (B13, B18, B99)

Branch `claude/hunt-w3-search`, PR #3755 (opened by the bot). Code head: c0c5ab2.
tsc run on c0c5ab2: 0 errors in branch files (`npm run typecheck`, 0 errors in total).

**Left to do:** paste the body below into PR #3755. The worker could not edit it
(`gh pr edit` is refused in cloud sessions; the task forbade `gh api`), so it
still holds the TO FILL stub. No preview URL: api.vercel.com is blocked from the sandbox.

## PR body (passes both label checkers)

## Summary
- B13: the event style filter (/search and Explore) offers Bachata, Sensual Bachata, Dominican Bachata, Salsa, Kizomba, Urban Kiz, Zouk, Brazilian Zouk. An older style still in a URL stays shown so it can be unticked. Dancer profile styles are unchanged.
- B18: /search asks for 50 rows a section; totals come from `section_counts` (fallback: today's numbers) and read "50 of 119" when rows are short.
- B99: `linkable: false` rows render without a link; `linkable_roles`, when present, decides which role page is linked (so a row with `linkable: false` but a listed dancer page still links there). VenueBlock shows plain name and address when `venue.linkable` is false.
- One existing assertion changed (explorePanel.test.tsx): it expected the old label "Bachata Sensual", which the brief replaces.
- Follow-up, not in this PR: the header search overlay (SearchOverlay.tsx, EnterResults.tsx) still prints row counts, not `section_counts`; neither file is in the brief.

## Verified on real data
- Shapes surveyed: prod read-only: search_public_v7 section_counts and linkable_roles for 4 queries (one person with no linkable role); event pages: 112 venues linkable, 10 not; all old and new style labels against search_public_v8.
- Checks run: npm run typecheck 0 errors; new tests 30 pass, 21 of them red without the fix; full unit suite (6 files red before the label update: that one now green, the other 5 also red on main, 17 tests, API key/network); knip, dancer-area isolation, mojibake, chunk-cycles, build pass; lint chain's 8 red links are identical on main.
- NOT verified: bundle-budget, first-load-requests, lazy-route-css, doc-weight and check:images fail or cannot measure in this sandbox (files named are not in this diff; not compared on main); PR check results; Vercel preview (api.vercel.com blocked).

## Phone QA
- Sizes checked: 390x844 and 320x844 (local dev server, prod data, search flags on)
- Walked: /search results with all cities, Filters drawer, a style filter, an event page whose venue has no page; no sideways spill.
- Not verified: real phone; images (media host blocked here); Explore results page and person rows in the browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAfxKvZNV693C8GYDX
