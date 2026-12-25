# Brief: Sweep the EVENT_SEO_TITLES switch (keep the ON behaviour)
Brief-version: 2
Branch: claude/seo-titles-sweep
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 80 lines
Design: none (no screen change: the live page already runs the ON path; this deletes the off path)

## Goal
METHOD step 11 sweep. The switch EVENT_SEO_TITLES has been ON in production since 2026-12-11 (owner click 2026-12-10: the switch and its old code are deleted 14 days after release). Delete the switch and the off-path code. The /event page must render exactly what it renders today with the switch on: title "Name | Area, City | Bachata Calendar" and the built description. No behaviour change for a live visitor.

The other switch named in the sweep order, EVENT_SUBDOMAIN_LINKS (and the build-time VITE_ENABLE_EVENT_SUBDOMAIN_LINKS), is already gone from code on main (flag cleanup M1/M2, docs/handover/flagclean-m2b.md). Confirm with the grep in "Done when" and say so in the handover; do nothing else for it.

## What main lacks
- extends: the /event loader still reads the server env switch instead of always building the SEO head -- grep: EVENT_SEO_TITLES
- extends: the exported helper that reads the switch is still on main and must be deleted -- grep: eventSeoTitlesEnabled

## Files
- app/routes/event.tsx
- app/routes/event.seoTitle.test.ts
- scripts/cf-deploy-env.mjs
- docs/ops/cloudflare-workers.md
- docs/handover/seo-titles-sweep.md (new)

## What to build
1. app/routes/event.tsx (26 KB: use scripts/safe-edit.py):
   - Delete `eventSeoTitlesEnabled` (line 54-56) and the `seoOn` const (line 338). Rewrite the comment on line 51 so it no longer says "switch" or "default OFF".
   - The Promise.all entry (line 353-355) becomes an unconditional `fetchSeoGeo(...)` call with the same two arguments.
   - `seoHead` (line 357-369): condition becomes `snap?.event?.name ? buildEventSeoHead({...}) : null`. Same arguments.
   - Line 423: `if (seoOn && seoGeo && !seoGeo.ok)` becomes `if (seoGeo && !seoGeo.ok)`. `seoGeo` is no longer nullable from the switch; simplify types only if tsc asks for it.
   - KEEP the fallbacks in meta() (`data?.seoTitle || ...`, `data?.seoDescription || description`): they still serve an event whose snapshot has no name. KEEP the degraded no-store header path and SEO_TITLE_HEADER.
2. app/routes/event.seoTitle.test.ts:
   - Delete the test "switch is off unless the env is exactly true" and the `eventSeoTitlesEnabled` import.
   - Rename "off (no seo keys): ..." to say it is the fallback when loader data carries no seo keys (snapshot without a name); keep its assertions. Rename "on: ..." to drop the word "on". Keep the geo and header tests unchanged.
3. scripts/cf-deploy-env.mjs: remove the `'EVENT_SEO_TITLES',` line from RUNTIME_NAMES (line 68). tests/cfDeploy.test.ts line 274 fails if a listed name is no longer read, so this must go in the same PR.
4. docs/ops/cloudflare-workers.md line 67: remove `EVENT_SEO_TITLES` from the "Uploaded:" list.
5. docs/handover/seo-titles-sweep.md: what was removed, the grep results, checks run, what was NOT verified.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, .env*, app/lib/eventSeoText.ts, ORGANISER_SUBDOMAIN_LINKS, HOME_ON_ROOT, LONDON_301, EVENT_SUBDOMAIN_TEST_LABELS, old briefs and handovers under docs/ that mention the switch (history), any file not listed under Files. In scripts/ only the one line in cf-deploy-env.mjs. If the job needs more than 5 files or 400 lines: STOP and say so in the handover.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same as signed in; the loader reads the geo with the anonymous client and the title is built for every visitor (existing geo tests cover it).
- No signal: n/a because the title is built on the server; a failed or slow geo read keeps today's behaviour (title without area, response no-store), covered by the existing "geo read error", "times out" and "degraded" tests, which must stay green.
- Reload or Back: n/a because the loader is a plain read; a reload runs the same code and gives the same title.
- Second save: n/a because this route saves nothing.
- Account type: n/a because the title does not depend on the account.
- Off or not loaded: the switch no longer exists, so there is no off state; an event snapshot with no name still falls back to the stored title and description (the renamed fallback test proves it).

## Done when
One push; `npx vitest run app/routes/event.seoTitle.test.ts tests/cfDeploy.test.ts tests/cfHeaders.test.ts` green; `npx tsc --noEmit` (or the repo typecheck script) no new errors; `grep -rn "EVENT_SEO_TITLES\|eventSeoTitlesEnabled" app src scripts tests workers .github` returns nothing; `grep -rn "EVENT_SUBDOMAIN_LINKS" app src scripts tests workers .github vite.config.ts` returns nothing (ORGANISER_SUBDOMAIN_LINKS is a different, live switch: leave it); PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:); delete the Phone QA section (no screen change); every CI job step that applies has been run and the per-job table is in the PR body; before the last push run the checks CI fails most (unit tests for the touched files, `npm run lint` chain, check-script-conventions); last commit subject ends with the [worker-done ...] marker.
