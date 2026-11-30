# Brief: P265: closing the ticket view does not re-run the event page loader (no LOADING flash on Back)
Brief-version: 2
Branch: claude/event-back-no-reload
Lane: normal. Repo 123constante/bachata-website. One PR.
Size: 5 files, ~80 lines

## Goal
Closing the ticket view on the event page (Back button, backdrop, phone back) must return to the event page with NO full-screen "Loading" splash and NO `.data` request. Today it flashes the splash for ~0.5 s on prod (sheet and full-screen ticket page alike).

## Cause (proved by reading main)
- `src/modules/tickets/EventTicketsPage.tsx:147` and `TicketPickerB1.tsx:148` open the ticket view with `window.history.pushState({ eventTickets: true }, '')` (SAME URL) and close it with `window.history.back()`.
- That Back is a POP to the same URL. React Router (framework mode) treats a same-URL navigation as a reload and re-runs the route loader (`.data` fetch). `app/NavigationSplash.tsx` shows the full-screen splash when `navigation.state === "loading"` lasts over SHOW_DELAY_MS.
- The event page is served by THREE routes, none exports `shouldRevalidate`: `app/routes/event.tsx` (www /event/:id), `app/routes/index.tsx` (event subdomain "/", most traffic now: www/event/:id 301s to <label>.bachatacalendar.co.uk), `app/routes/event-night.tsx` (subdomain "/19-dec" nights). `app/root.tsx:230` already exports `shouldRevalidate() { return false }` for the root only.

## What main lacks
- a shouldRevalidate on the event page routes that skips a same-URL non-form navigation -- grep: sameUrlNoRevalidate

## Files
- app/routes/event.tsx
- app/routes/index.tsx
- app/routes/event-night.tsx
- app/lib/sameUrlRevalidate.ts (new)
- app/lib/sameUrlRevalidate.test.ts (new)

## What to build
1. `app/lib/sameUrlRevalidate.ts`: export `sameUrlNoRevalidate(args)` taking React Router's `ShouldRevalidateFunctionArgs` (import the type from "react-router"). Return `false` when `args.formMethod` is null/undefined AND `args.currentUrl.href === args.nextUrl.href` (pathname + search + hash all equal). Otherwise return `args.defaultShouldRevalidate` unchanged. Comment (plain English, 2-4 lines) saying why: the ticket view pushes a same-URL history entry and closes with history.back(); without this the POP re-runs the loader and shows NavigationSplash (P265).
2. In each of the three route files add `export { sameUrlNoRevalidate as shouldRevalidate } from "../lib/sameUrlRevalidate";` (or an equivalent `export function shouldRevalidate(args) { return sameUrlNoRevalidate(args); }`). Change nothing else in those files.
3. `app/lib/sameUrlRevalidate.test.ts` (vitest, table-driven): same href + no form -> false; same href + formMethod "POST" -> defaultShouldRevalidate (true and false cases); different pathname -> default; different search (e.g. ?night=19-dec vs none) -> default; different hash only -> default. Plus one test importing the three route modules (or reading their source) proving each exports `shouldRevalidate` that is `sameUrlNoRevalidate` / returns false for a same-URL no-form case. If importing a route module drags in server-only code that breaks vitest, read the file text and assert the export line instead.
4. Do NOT change EventTicketsPage.tsx, TicketPickerB1.tsx, NavigationSplash.tsx or root.tsx.

## Checks
- `npm run test:unit -- app/lib/sameUrlRevalidate` green, then the full `npm run test:unit`, `npm run lint`, `npx tsc --noEmit` (or the repo's typecheck script) green.
- Read `.github/workflows` and run every step of every job that applies to these paths; put the per-job table in the PR body.
- If a browser is available: 390x844, open an event with our tickets (e.g. /event/ritmodebachatafestival), tap Buy tickets, tap Back: no "Loading" splash and no `.data` request in the network log. If not available, say so under NOT verified (the lead walks it).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
