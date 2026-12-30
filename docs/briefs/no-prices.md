# Brief: No price cards on festival pages
Brief-version: 2
Branch: feat/no-prices
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 8 files, about 300 lines (mostly deletions)
Design: https://claude.ai/artifact/9ebwd9FNCjAACUqxW548mf (owner: build this, 2026-12-30). The branch already holds the drawn screens (commit 3bd0adc9a): build on it, keep what they show.

## Goal
Owner decision: a festival selling on its own site shows no prices; when we sell, only the ticket button. Stored passes are kept: no write may change series.passes, no data change.

## What main lacks
- extends: festival JSON-LD offers carry no price when we do not sell (not live) -- grep: festivalJsonLdOffers
- extends: the admin festival editor no longer has a Passes screen, row or dropped-pass notice -- grep: FestivalPasses
- extends: the public festival page shows no pass price cards, only the ticket button -- grep: ticket-grid

## Files
- src/pages/FestivalDetail.tsx
- src/modules/event-page/utils/festivalTicketing.ts
- src/modules/organiser/p3/festival/FestivalAdminPage.tsx
- src/modules/organiser/p3/festival/FestivalPage.tsx
- src/modules/organiser/p3/festival/FestivalExtras.tsx
- src/modules/organiser/p3/festival/festivalModel.ts
- src/modules/organiser/p3/festival/__tests__/festivalModel.test.ts
- src/modules/organiser/p3/festival/__tests__/festivalScreens.test.tsx

## What to build
1. festivalTicketing.festivalJsonLdOffers: not live returns no offers (the link-only offer comes from ticketLink); live keeps our ticket types. Check FestivalDetail still passes what it needs and drop the dead passes list and unused code.
2. Admin festival editor: remove the passes view, the dropped-pass notice and its jump, FestivalPage passes/onPasses props, FestivalPasses, and now-unused pass helpers in festivalModel (only if nothing else imports them; grep first).
3. Remove dead .ticket-grid/.tix CSS in FestivalDetail if it lives there.
4. Do not change FestivalTicketsPage (our own checkout), RaffleParts or the parser of passes. prototype/no-prices stays as is.
5. Update tests. Add tests: not-live JSON-LD has no price; public page renders no pass card.
6. PR: open from feat/no-prices (gh pr create).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public page shows the same ticket button, no prices.
- No signal: n/a, no new read or save.
- Reload or Back: an old passes view in history or state falls back to the festival page, no blank screen.
- Second save: n/a, a save is removed; other festival saves keep stored passes.
- Account type: only the admin editor changes; dancers and organisers see the public page.
- Off or not loaded: ticket check pending shows no price and no broken link; no link and we do not sell hides the ticket section.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
