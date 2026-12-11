# BRIEF: review website PR #3009 r1 (festival 301)

Size: 1 file, 60 lines

Independent read-only review, hard-tier (routing + cache). Repo 123constante/bachata-website, PR #3009, branch claude/seo-festival-301. Review the PR head (read it with `git rev-parse origin/claude/seo-festival-301`; expected 3f28703a28ffe2deea45fcb9db2db63649c78cad; if different, review the new head and say so). No gh needed, no edits to the PR branch. Write docs/review/3009-r1.md on your review branch (file name exactly that). First line exactly: `# Review PR #3009 r1, head <full sha>`, then `## Verdict: PASS|PASS WITH NITS|BLOCK`, `## Hard-tier: PASS|FAIL`.

What the PR does: app/routes/festival.tsx loader throws one 301 from www/apex `/festival/<slug|uuid>` to `https://<slug>.bachatacalendar.co.uk/`, behind eventSubdomainLinksEnabled(), mirroring the D2a block in app/routes/event.tsx. Tests: tests/festivalLoaderSubdomain301.test.ts.

## Check
1. Diff vs origin/main touches only festival.tsx and the new test (the handover doc was deleted in a later commit; confirm it is not in the diff).
2. Mirrors event.tsx D2a: same host read, same helpers, same query handling (occurrenceId + ref only). Any difference, say why it matters.
3. Order: after the hidden 404/410 check, before redirectUuidToSlug. Hidden/archived festival still 404/410, never a 301.
4. Switch off, *.vercel.app, subdomain host, slug that is not a valid label: no redirect (read isSubdomainLabel and isWwwOrApexHost).
5. Redirect loop: could the short address ever route back to www /festival/<slug> (routes/index.tsx, event.tsx www-event branch)? Trace it.
6. A festival whose slug is a valid label but whose short address does NOT serve (eventHostServable false, test-label gate): is the 301 a dead end? Compare with what event.tsx does for the same case.
7. Cache: the 301 is thrown with no extra headers like event.tsx's. Read app/edgeCacheControl.ts and app/cacheTags.ts: is a festival 301 cached or tagged any differently from the event 301? Can a stale 200 stay cached after switch-on and how is it purged (note only; switch-on is a later step).
8. In-app `/festival/<uuid>` links (cards.tsx, mapTypes.ts, searchRpc.ts etc.) are untouched: with the switch on, a client-side navigation to the framework route that throws a cross-origin 301, what happens? Read the router setup and say PASS-with-risk or BLOCK for the switch-on step (not for this PR, switch is off).
9. Run `npx vitest run tests/festivalLoaderSubdomain301.test.ts` and report; mutate the redirect condition once and confirm a case fails.
Keep it short.
