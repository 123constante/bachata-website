# Brief: P265 follow-up: festival page Back from tickets does not re-run the loader
Brief-version: 1
Branch: claude/festival-back-no-reload
Lane: normal. Repo 123constante/bachata-website. One PR.
Size: 3 files, ~15 lines

## Goal
Closing the ticket view on /festival/:id (Back, backdrop, phone back) must return with NO full-screen "Loading" splash and NO `.data` request, same as the event page after website#2579.

## Cause (proved by reading main)
- `src/pages/FestivalDetail.tsx:4128` opens `FestivalTicketsPage`, which wraps `EventTicketsPage` (`src/modules/tickets/EventTicketsPage.tsx:147` pushState same URL, closes with history.back()).
- website#2579 added `app/lib/sameUrlRevalidate.ts` and exported it as `shouldRevalidate` from event.tsx, index.tsx, event-night.tsx. `app/routes/festival.tsx` (route "festival/:id") was missed (review docs/review/2579-r1.md nit 1).

## What main lacks
- festival.tsx shouldRevalidate export -- grep: `sameUrlNoRevalidate as shouldRevalidate` in app/routes/festival.tsx

## Files
- app/routes/festival.tsx
- app/lib/sameUrlRevalidate.test.ts
- app/lib/sameUrlRevalidate.ts

## What to build
1. `app/routes/festival.tsx`: append `export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";` at the end. Change nothing else.
2. `app/lib/sameUrlRevalidate.test.ts`: add `'festival'` to the `it.each([...])` list of route files in the "event page routes export it" block (rename the describe to "ticket view routes export it").
3. `app/lib/sameUrlRevalidate.ts`: add ONE comment line under the existing comment: a later `useRevalidator().revalidate()` on these routes would be a no-op (same URL, no form), so add an exception here if one is ever needed (review nit 2). No code change.

## Checks
- `npm run test:unit -- app/lib/sameUrlRevalidate` green, then full `npm run test:unit`, `npm run lint`, typecheck green.
- Read `.github/workflows`, run every step of every job that applies to these paths; per-job table in the PR body.
- If a browser is available: 390x844, open a festival with our tickets, tap tickets, tap Back: no "Loading" splash, no `.data` request. If not, say so under NOT verified (the lead walks it).

## Do NOT touch
Any file not listed under Files. In particular EventTicketsPage.tsx, TicketPickerB1.tsx, FestivalDetail.tsx, NavigationSplash.tsx, root.tsx, calendar files, dialog.tsx, workflows, scripts/**, .env*.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; per-job table in the PR body; last commit subject ends with the [worker-done ...] marker.
