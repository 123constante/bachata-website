# Brief: List cache and feed and export escaping
Brief-version: 2
Branch: claude/p972-web-output
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 6 files, 50 lines
Design: no screen: none (db/docs/ci)

Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`. Never run `gh api`.
The repo is public: keep the branch, commit messages and PR text short and neutral ("tidy", "hardening"), with no description of how anything could be misused.
No visible screen change: no drawing, nothing to inventory.

## Goal
Public lists update when a person changes, and text in feeds, embeds and exports is escaped.

## What main lacks
- extends: people list pages use the event landing cache tag only -- grep: people-list

## Files
- app/cacheTags.ts
- app/routes/list.dancers.tsx
- app/routes/api.embed.calendar.tsx
- app/routes/api.ics.calendar.tsx
- app/lib/staleTab.ts
- src/modules/organiser/p3/tickets/salesReportModel.ts

## What to build
1. cacheTags.ts (about line 186) and list.dancers.tsx (about line 21): a change to a person (hidden, surname hidden) must also clear the /dancers, /teachers and /djs list HTML, not only their own page.
2. api.embed.calendar.tsx (about line 125): escape or encode the cover address inside `url('...')`.
3. api.ics.calendar.tsx (about line 64): escape `\r` as well as `\n`.
4. salesReportModel.ts (about lines 112-116): a cell is guarded against formulas even when a spreadsheet splits columns on `;`.
5. staleTab.ts (about line 56): only return a same-site path (never one starting `//`).
Each point gets a test that fails on the unfixed code.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (test files for listed files are allowed).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public pages and feeds, same for everyone
- No signal: n/a because server output
- Reload or Back: staleTab reload still lands on the same page
- Second save: n/a because nothing is saved
- Account type: n/a because public
- Off or not loaded: n/a because no switch

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
