# Brief: Picture and share-card limits
Brief-version: 2
Branch: claude/p972-web-media
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 4 files, 60 lines
Design: no screen: none (db/docs/ci)

Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`. Never run `gh api`.
The repo is public: keep the branch, commit messages and PR text short and neutral ("tidy", "hardening"), with no description of how anything could be misused.
No visible screen change: no drawing, nothing to inventory.

## Goal
Picture routes do bounded work for any request.

## What main lacks
- extends: picture routes have no size or variant limit -- grep: limitInputPixels

## Files
- workers/images.ts
- workers/sharp-shim.ts
- app/lib/ogCardRender.ts
- app/routes/api.og.card.tsx

## What to build
1. images.ts (about line 92): the source picture's query string creates a new variant each time. Keep only what real stored picture addresses need: survey them read-only first.
2. images.ts (about line 206): do not read a very large source whole; check content-length (own media host also holds videos up to 50 MB) and refuse or pass through above a sensible limit.
3. ogCardRender.ts (about line 170) and sharp-shim.ts (about line 131): add a pixel limit before decoding; fall back to the normal card without the picture.
4. api.og.card.tsx (about lines 120-126): a one-year shared cache with no tag means a card for a taken-down event stays reachable. Give it the event's cache tag (same tags the page uses) or a shorter shared lifetime.
Survey real picture dimensions and sizes so no live picture is refused. Each point gets a test that fails on the unfixed code.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (test files for listed files are allowed).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public routes, same for everyone
- No signal: n/a because these are server routes
- Reload or Back: n/a because no screen state
- Second save: n/a because nothing is saved
- Account type: n/a because public
- Off or not loaded: a missing or refused picture gives the existing fallback card

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
