# Brief: top nav v2 W2 -- new top bar (phone + computer) behind VITE_ENABLE_NAV_V2

Branch: claude/top-nav-v2-bar
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 4 files, ~250 lines
Brief-version: 2

READ THIS BRIEF WITH: `git fetch origin brief/top-nav-v2-bar && git show FETCH_HEAD:docs/briefs/top-nav-v2-bar.md`.
NEVER run `gh api` in this repo (it sits on a permission prompt forever).

## Goal
Owner approved mockup v6 ("build this" 2026-11-30): https://claude.ai/artifact/By5MSavbL7xk81BqKzi3qs
Today the phone bar shows ONLY logo + menu (homePolish hides search/account/sign-in on phone,
src/components/GlobalHeader.tsx:217/226/239). New bar, all behind a NEW flag `navV2`, default off:
- Phone (< md): Logo | search icon | Sign in (signed out) or account icon (signed in) | menu icon.
  Menu button ALWAYS visible; only the logo shrinks (min-w-0, image scales down) when space runs out;
  buttons never shrink. Must fit at 320px wide with no sideways scroll.
- Computer (md+): Logo | Tonight, Festivals, Venues, Community links | search | "Sell tickets" | Sign in or
  account | menu icon (NEW on computer; opens the existing MenuSheet). Organisers link leaves the bar (it is
  already in the menu). No Weekend link, no chip row; emojis unchanged; MenuSheet content unchanged.

## What main lacks
- nav v2 flag registered in featureFlags -- grep: VITE_ENABLE_NAV_V2
- header test for the v2 bar layout -- grep: GlobalHeaderNavV2

## Files
- src/lib/featureFlags.ts (add `navV2: import.meta.env.VITE_ENABLE_NAV_V2 === 'true'`, same style as venueAdd at :18)
- src/components/GlobalHeader.tsx (safe-edit; >2 KB)
- src/components/__tests__/GlobalHeaderNavV2.test.tsx (new)
- src/lib/__tests__/featureFlags.navV2.test.ts (new; copy src/lib/__tests__/featureFlags.venueAdd.test.ts)

## What to build
0. Write INVENTORY.md first: every control in the bar today (GlobalHeader.tsx file:line), every one in the mockup
   (phone + computer, signed out / signed in / auth resolving / on /event/:id back link / searching), each mapped
   to keep / move / new. Build only after it exists, and report the coverage count (inventory items covered /
   total) at the end. Do not commit INVENTORY.md.
1. Flag OFF: header renders byte-for-byte as today (existing GlobalHeader tests stay green untouched).
2. Flag ON:
   - NAV_ITEMS for the computer bar become Tonight (city segment tonight), Festivals (/festivals, emoji
     U+1F389), Venues (city segment venues), Community (WhatsApp, external, unchanged). Organisers removed
     from the bar only when navV2 is on.
   - Search: phone = 44x44 icon button (lucide Search) that calls `useSearch().openSearch` (same as
     SearchTrigger.tsx); computer = the existing `<SearchTrigger />` (or HeaderSearch when searchV5 is off, as
     today). The `max-md:hidden` homePolish hiding at :217/:226/:239 does NOT apply when navV2 is on.
   - "Sell tickets" (computer only, emoji U+1F39F U+FE0F, ghost style like the nav links) links to
     `/for-organisers`. Do not add a data query to the header (it mounts on every page).
   - Account icon / Sign in: same rules as today (showAccount / showSignIn, authStatus gate), visible on phone too.
   - Menu button: rendered whenever navV2 OR homePolish is on, on phone AND computer (drop `md:hidden` under
     navV2); opens the existing lazy MenuSheet. Preload MenuSheet on pointerenter/focus of the button
     (`import('@/modules/home-polish/MenuSheet')`), no first-load weight.
   - Tap targets explicit px (44px), not rem (site html font-size is ~13.5px on phones).
   - /event/:id keeps its "All events" back link in place of the logo.
3. Tests (GlobalHeaderNavV2.test.tsx), table-driven: flag off/on x signed out / signed in / auth resolving x
   phone/computer class checks: phone shows search, sign-in-or-account, menu; computer shows Festivals, Sell
   tickets, menu, no Organisers; menu click mounts MenuSheet; flag off = no Festivals/Sell tickets in bar.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx,
calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/home-polish/**,
src/components/search/** (W3 owns them), supabase/**, migrations, workflows, scripts/**, .env*, any file not
listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and
"## Phone QA" (- Sizes checked: 320, 390x844, 1280 / - Walked: signed out + signed in, longest city name
(26 chars) / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is
in the PR body; last commit subject ends with the [worker-done ...] marker.
