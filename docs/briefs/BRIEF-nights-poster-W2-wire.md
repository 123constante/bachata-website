Branch: claude/nights-poster-wire
Size: 5 files, ~260 lines
Brief-version: 2
Model: opus
Lane: normal

# WEBSITE: Nights poster card W2 -- mount the card behind a new switch (off) + remove the "Nights" title + no-home-city path

Owner "build this" 2026-12-12. Runs AFTER W1 (`PartyPosterCard`, `joinedLine`, `PartyDay.joined`) is merged to main. Source of truth: `docs/design/nights-poster/` (mockup `mockup.html.md`, spec `n1..n4-*.json`, `FEATURE.md`). Work on a NEW branch from `main`. NEVER run `gh api`.

## What main lacks
- no switch: grep -n nightsPosterCard src/lib/featureFlags.ts returns nothing
- PartyWeekPicker still renders its old card; the Nights page still has the "Nights" ScreenTitle (NightsScreen.tsx ~146, NightsOff.tsx ~19, className nights-poster-ptitle)

## Files
0. INVENTORY.md first (not committed): FEATURE.md journeys / grid cells / done sentences -> where covered; GAPs. PR body ends with the coverage count.
1. EDIT `src/lib/featureFlags.ts`: add `nightsPosterCard: import.meta.env.VITE_ENABLE_NIGHTS_POSTER_CARD === 'true'` next to `partyWeek` (same comment style, OFF default). Also export `NIGHTS_POSTER_CARD_ENABLED = () => ...` in `partyWeekApi.ts` the same way `PARTY_WEEK_ENABLED` is (requires PARTY_WEEK_ENABLED too).
2. EDIT `src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx`: keep ALL data logic (join/leave handlers, `sending` ref, busy, `weekMoved`, errors, cities, home city). When `NIGHTS_POSTER_CARD_ENABLED()` render `<PartyPosterCard .../>` instead of the old markup, passing the existing handlers. "Other night" selection and joined nights set (several nights may be joined; `away` = joined nights other than the viewed one, names sorted, "Sat, Sun and Mon" form). Join silently uses the dancer's home city. No home city / home city not in the active list / cities query failed: pass `cityPick` (the existing inline picker) so nobody is stuck. Error replies keep the card and chosen night, show the existing message text. Flag off = file behaves exactly as today.
3. EDIT `NightsScreen.tsx` and `NightsOff.tsx`: when the switch is on, do NOT render the `Nights` ScreenTitle. Off = unchanged.
4. NEW `__tests__/partyPosterWire.test.tsx`: table: switch on/off x (NightsScreen, NightsOff): on => poster card (title "Tonight's group chat"), no "Nights" title; off => today's markup. Join sends `register_party_interest_v1` with the home city and the viewed date; second join on another night keeps the first night starred; leave hidden when chat open; no-home-city shows the city picker; join error keeps the viewed night.
5. EDIT `__tests__/partyWeekPicker.test.tsx` only if a flag-off assertion needs a mock for the new flag.

## Do not touch
supabase/**, workflows, scripts/**, .env*, PartyChatCard.tsx, AfterPartyBox.tsx, anything under screens/home, the W1 files except for a bug fix you list in the PR body.

## Done when
`npx vitest run src/modules/dancer-app/screens/nights` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; `node scripts/check-dancer-area-isolation.mjs`; title `feat(dancer-app): Nights poster card mounted (flag VITE_ENABLE_NIGHTS_POSTER_CARD off)`.
