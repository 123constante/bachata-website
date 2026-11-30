# Brief A: one-button bottom bar + small action row (WEBSITE, flag off)

Owner approved mockup "build this" 2026-11-30: https://claude.ai/artifact/YDwHcAx2ao3hG5wSDyZ7ix
Branch: `claude/ticket-sheet-bar`. Brief B (ticket sheet) runs on the SAME branch after you. One PR total: open it as DRAFT titled
`feat(event): one-button bar + ticket sheet behind VITE_ENABLE_EVENT_SHEET_BAR`; brief B finishes it.

Read the brief with `git fetch origin brief/ticket-sheet-bar && git show FETCH_HEAD:docs/briefs/ticket-sheet-bar-A.md`.
NEVER run `gh api` (it sits on a permission prompt forever in this repo).

Size: 5 files, 250 lines

## Step 0: inventory first
Before any code, write `docs/briefs/ticket-sheet-bar-A/INVENTORY.md` on the branch: every field, state and option this brief touches in the current Website (bar states, row buttons, sheet stages, close paths), file:line cited, from the public event page and the admin app where relevant (ticket type states: on sale, not open yet, closed, paused, free, per-night). List GAPs. End with a coverage count (N states inventoried, N covered by tests). Then build.

## Scope
1. `src/lib/featureFlags.ts`: add `eventSheetBar: import.meta.env.VITE_ENABLE_EVENT_SHEET_BAR === 'true'` with a one-line comment
   ("Event page: one big button in the bottom bar, Directions/Calendar/Share row above the grid, our tickets open as a sheet. OFF = today.").
   Do NOT add it to .env.production or Vercel. Off everywhere.
2. NEW `src/modules/event-page/bento/primaryKind.ts`: one pure function, the single home for "what is the big button":
   ```ts
   export type PrimaryKind = 'buy' | 'choose-night' | 'quiet' | 'pending' | 'ticket-link' | 'directions' | 'none';
   export function primaryKind(i: { inSite: boolean; quiet: boolean; quietLabel: string; pending: boolean; ticketUrl: string | null; directionsUrl: string | null }): PrimaryKind
   ```
   Order: inSite -> 'buy'; quiet && quietLabel==='Choose a night' -> 'choose-night'; quiet -> 'quiet'; pending -> 'pending';
   ticketUrl -> 'ticket-link'; directionsUrl -> 'directions'; else 'none'. Must give exactly today's choice in
   `EventStickyActionBar.tsx` (inSite / quiet / pending / `!inSite && !quiet && !pending && ticketUrl` / `directionsIsPrimary`).
3. `src/modules/event-page/bento/EventStickyActionBar.tsx`:
   - compute `kind = primaryKind(...)` and use it for today's branches too (flag off must render byte-identical markup: prove with the existing tests).
   - new optional prop `onPrimaryKind?: (k: PrimaryKind) => void`, called in an effect when kind changes (BentoPage uses it to hide the small Directions).
   - flag ON (`flags.eventSheetBar`): render ONLY the one big button for `kind` (same styles/labels/testids as today, full width), no secondary
     Directions, no calendar icon, no share icon. Keep the "Tickets elsewhere" small link above the bar exactly as today in the quiet case.
     `kind==='none'` -> render no bar at all (no `data-sticky-action-bar` element, so the footer padding goes too).
   - flag OFF: unchanged.
4. NEW `src/modules/event-page/bento/EventQuickActions.tsx`: the small row, used by BentoPage in brief B (do not wire it into BentoPage here).
   Props: `{ eventId, directionsUrl: string|null, showDirections: boolean, canAddToCalendar: boolean, onAddToCalendar, shareTitle, shareSubtitle }`.
   Three equal pills in one row, `flex gap-2 mb-3`, each `h-[44px]` (explicit px: html font is ~13.5px on phones, rem sizes render small),
   `text-[13px] font-semibold rounded-full`, GHOST look as the bar (`hsl(var(--bento-surface-raised))`, border `hsl(var(--bento-fg-muted) / 0.25)`),
   lucide icons Navigation / CalendarPlus / Share2 at 16px. Labels: "Directions", "Calendar", "Share" (aria-label "Add to calendar" on Calendar).
   Directions = `<a target=_blank rel="noopener noreferrer">` with `recordEventLinkClick({eventId, linkType:'other', targetUrl, source:'bento_quick_row:directions'})`.
   Share = `shareEvent({ eventId, title, subtitle, source: 'bento_quick_row' })` from `utils/eventActions`.
   Hidden: Directions when `!showDirections || !directionsUrl`; Calendar when `!canAddToCalendar`. Share always. If only Share is left it still
   renders (one pill, not stretched past 50% width).
5. Tests: extend `src/modules/event-page/bento/__tests__/ticketLead.matrix.test.tsx` (or a sibling `primaryKind.test.ts` if that file is the
   wrong shape: then 5 files means put the row test inside it too) with a table: every PrimaryKind input row -> kind; flag OFF bar markup
   unchanged for each state; flag ON bar shows exactly one button per kind and none for 'none'; EventQuickActions hides Directions / Calendar
   per props and always shows Share. Use `vi.stubEnv`/module mock for the flag the way neighbouring tests do.

## Not in scope
BentoPage wiring, the ticket sheet, EventTicketsPage, TicketPickerB1: brief B. No copy outside the labels above. No tracking changes beyond the
two new `source` strings. HTML entities in JSX, never raw Unicode punctuation.

## Done when
`npm run test:unit` green, `npm run lint` chain green (eslint tail informational), `npx tsc --noEmit` clean, pushed early and often to
`claude/ticket-sheet-bar`, draft PR open with the template body ("Verified on real data" block: say "flag off; walk in brief B").
