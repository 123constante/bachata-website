# Brief: fix(join): right source on shared phones and event subdomains
Brief-version: 2
Branch: claude/seo-join
Fix-of: #3679
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same PR.
Size: 6 files, 150 lines
Design: card unchanged (the added z-10 on Close stays)

Never run `gh api` in this repo (it hangs on a permission prompt). Read this brief with git fetch + git show.

## Goal
A new account is never saved with another person's source, and arrivals on event subdomains are saved as event arrivals.

## What main lacks
- Nothing records where a new account came from -- grep: record_signup_source_v1

## Files
- src/lib/joinAsk.ts
- src/lib/signupSource.ts
- src/lib/entryReferrer.ts
- tests next to the existing join and signup source tests

## What to build
Write each test first and see it fail.
1. HIGH: person A signs in (arrived on an event page from Instagram), signs out (no reload), person B taps Join free and signs up: B is saved with A's type, path, referrer and utm. Once anyone has been signed in during this page load, joinHref must use only the current page, no referrer or utm; also clear or ignore sessionStorage bc_entry_referrer after sign-out. Test exactly that sequence.
2. MEDIUM: on an event subdomain (<label>.bachatacalendar.co.uk, not www) the type must be `event`, not home or other. On the in-page or full hop from a subdomain to www /auth, carry type, path and outside referrer in the link parameters (no new storage). Replace the test that sets the held value by hand with one that crosses hosts. If one hop cannot carry it, say which under NOT verified.
3. MEDIUM: src/lib/signupSource.ts lines 5-6 import pageLoad twice (tsc Duplicate identifier). Delete one; run tsc and report truthfully.
4. LOW: lower-case utm_source and cut at 40 characters, entry path at 120 (the SQL limits).
5. LOW: HomeMapCard.tsx links with ?from=tonight, which reads as a join link after a reload. Count the params as a join link only when `fp` or `ref` is present too (keep behaviour for private types that send no path), or rename `from`.
6. PR body: replace TO FILL with docs/handover/2026-12-26-seo-join-pr-body.md, with the tsc line corrected.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: card shows; the link carries only this person's source
- No signal: n/a because behaviour does not change in this fix
- Reload or Back: a map link with from=tonight is not read as a join link
- Second save: n/a because the database ignores it, unchanged
- Account type: every new account gets its own source, including a second person on one phone
- Off or not loaded: n/a because behaviour does not change in this fix

## Done when
One push; tests green; every CI job step that applies has been run; last commit subject ends with the [worker-done ...] marker.
