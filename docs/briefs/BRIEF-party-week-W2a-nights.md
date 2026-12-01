Branch: claude/party-week-nights
Size: 5 files, ~150 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: After-party 7-day picker W2a -- mount PartyWeekPicker on Nights (replaces PartyChatCard when VITE_ENABLE_PARTY_WEEK is on) + review nits

Owner "build this" 2026-12-01 on the 7-day picker mockup (https://claude.ai/artifact/1ypwdnzVpeXJuYWwfoCcCx, cases N1 + N2). The shared component `src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx` is merged (website#2675, flag off, not mounted). This PR mounts it at the top of Nights. Home is a separate PR (W2b): do NOT touch Home. Work on a NEW branch from `main`. NEVER run `gh api`.

## What main lacks
- nothing renders the picker -- grep: partyWeekPickerLazy
- day buttons stay tappable while a join/leave is sending -- grep: setBusy('leave')

## Files
0. Write INVENTORY.md first (work notes, not committed): mockup cases N1 + N2, flag on and off on both Nights screens, each nit, GAPs. End the PR body with the coverage count.
1. NEW `src/modules/dancer-app/screens/nights/partyWeekPickerLazy.ts`: `export const PartyWeekPicker = lazyWithRetry(() => import('./PartyWeekPicker'));` (copy the shape of `partyChatCardLazy.ts`; one definition shared by Nights now and Home in W2b).
2. EDIT `src/modules/dancer-app/screens/nights/NightsScreen.tsx` (l.143-147): when `PARTY_WEEK_ENABLED()` (from `./partyWeekApi`) render `<Suspense fallback={null}><PartyWeekPicker where="nights" ticketDates={...} /></Suspense>` INSTEAD of the PartyChatCard block; flag off = the PartyChatCard block exactly as today. `ticketDates` = `nights.upcoming` rows whose `occurrenceId` has 1+ tickets in `byNight` (already in this component, filled only when NIGHTS_TICKET_QR is on), mapped to their `date` (drop null dates). No new fetch.
3. EDIT `src/modules/dancer-app/screens/nights/NightsOff.tsx`: same swap (no ticketDates: the going module is not loaded there).
4. EDIT `src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx` (review 2675-r1 nits):
   - l.137: the template string uses a raw `’` -> write `\u2019` (escape, not the character).
   - Each of the 7 day buttons gets `disabled={!!busy}` (selection must not move while a join or leave is sending).
5. EDIT `src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx`:
   - raw `’` at l.114, 116, 117, 129, 266 -> `\u2019` (escape, not the character).
   - new test: day buttons disabled while a join is pending, enabled after.
   - new table test: NightsScreen and NightsOff x (PARTY_WEEK on / off): on = picker section (aria-label "After-party: pick a night") and NO PartyChatCard; off = PartyChatCard exactly as today and no picker. Mock the lazy modules / RPCs as `partyChatNightsOff.test.tsx` does.

## Do not touch
supabase/**, workflows, scripts/**, .env*, src/lib/featureFlags.ts (website#2677 adds partyWeek), PartyChatCard.tsx, AfterPartyBox.tsx, anything under screens/home.

## Done when
`npx vitest run src/modules/dancer-app/screens/nights` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; `node scripts/check-dancer-area-isolation.mjs`; PR body from template, title `feat(dancer-app): after-party week picker on Nights (flag VITE_ENABLE_PARTY_WEEK off)`.
