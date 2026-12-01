Branch: claude/party-week-home
Size: 4 files, ~160 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: After-party 7-day picker W2b -- PartyWeekPicker on Home (replaces AfterPartyBox when VITE_ENABLE_PARTY_WEEK is on)

Owner "build this" 2026-12-01 on the 7-day picker mockup (https://claude.ai/artifact/1ypwdnzVpeXJuYWwfoCcCx, Home cases H1-H4). The shared picker `src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx` is merged (website#2675); its lazy wrapper `src/modules/dancer-app/screens/nights/partyWeekPickerLazy.ts` comes with website#2678 (Nights mount). Work on a NEW branch from `main` AFTER #2678 is merged (check: `git show origin/main:src/modules/dancer-app/screens/nights/partyWeekPickerLazy.ts` exists; if not, stop and say so). Do NOT touch Nights. NEVER run `gh api`.

## What main lacks
- Home never renders the picker -- grep in screens/home: partyWeekPickerLazy

## Files
0. Write INVENTORY.md first (work notes, not committed): Home cases H1-H4, flag on and off on both Home screens, each Home view state, GAPs. End the PR body with the coverage count.
1. EDIT `src/modules/dancer-app/screens/home/poster/PosterHome.tsx` (l.117 `{anyValid && <AfterPartyBox occurrenceId={first.occurrenceId} />}`): when `PARTY_WEEK_ENABLED()` (from `../../nights/partyWeekApi`) render `<Suspense fallback={null}><PartyWeekPicker where="home" ticketDates={...} startDate={...} /></Suspense>` (PartyWeekPicker from `../../nights/partyWeekPickerLazy`) INSTEAD of AfterPartyBox, same `anyValid` condition, same place (under the stub). `ticketDates` = the `eventDate` of the shown tickets whose status is QR-shown (`/^\d{4}-\d{2}-\d{2}$/` only, de-duplicated); `startDate` = `first.eventDate` when it matches that pattern, else null. Flag off = AfterPartyBox exactly as today.
2. EDIT `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`:
   - flag off: l.94 AfterPartyBox line exactly as today.
   - flag on: drop that AfterPartyBox line, and render ONE picker right after `{top}` in the returned JSX for every NOT-loading state (ticket night, planned night, history, brand new, history error): `{!loading && PARTY_WEEK_ENABLED() && <Suspense fallback={null}><PartyWeekPicker where="home" ticketDates={...} startDate={...} /></Suspense>}`. `ticketDates` = QR-shown `tickets` eventDates (same rule as file 1; empty when no ticket night); `startDate` = the ticket night date `key` when there is a ticket night, else null. No new fetch, no new hook.
3. EDIT `src/modules/dancer-app/screens/home/poster/__tests__/PosterHome.test.tsx`: table test flag on/off: on + valid ticket = picker section (aria-label "After-party: pick a night"), NO AfterPartyBox; on + all tickets refunded/cancelled = neither; off = AfterPartyBox exactly as today, no picker. Assert ticketDates/startDate props passed (mock the lazy module to a stub that prints its props). Mock RPCs the way `afterPartyBox.test.tsx` / `nights/__tests__/partyWeekPicker.test.tsx` do.
4. EDIT `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`: table test flag on/off x (loading, ticket night with QR, planned night, history, brand new, history error): on = exactly one picker in every non-loading state and none while loading, no AfterPartyBox; off = today's output (AfterPartyBox only on ticket night with QR), no picker.

Flag stub in tests: `vi.stubEnv('VITE_ENABLE_PARTY_WEEK', 'true')` or mock `partyWeekApi`'s `PARTY_WEEK_ENABLED` -- copy whichever the Nights test on main uses.

## Do not touch
supabase/**, workflows, scripts/**, .env*, src/lib/featureFlags.ts, AfterPartyBox.tsx, anything under screens/nights (PartyWeekPicker.tsx included), CSS files.

## Done when
`npx vitest run src/modules/dancer-app/screens/home` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; `node scripts/check-dancer-area-isolation.mjs`; HTML entities or `\u` escapes only, never raw curly quotes. PR body from template, title `feat(dancer-app): after-party week picker on Home (flag VITE_ENABLE_PARTY_WEEK off)`.
