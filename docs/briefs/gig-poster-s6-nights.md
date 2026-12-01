Branch: claude/gig-poster-s6-nights
Size: 4 files, 320 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1b, slice S6 -- Nights tab in the poster look (flag OFF)

The poster shell (S1, website#2607) paints the app paper-cream when `GIG_POSTER_ENABLED` (src/modules/dancer-app/shell/gigPosterFlag.ts) is on. The Nights tab still draws dark cards and white headings, so "Nights" is invisible on paper. This slice restyles Nights to mockup sections 05A (with nights) and 05B (empty). Flag off = Nights exactly as today.
Read this brief with `git fetch origin brief/gig-poster-s6-nights && git show FETCH_HEAD:docs/briefs/gig-poster-s6-nights.md`. Spec (CSS + markup VERBATIM): `git fetch origin brief/gig-poster-s5-me && git show FETCH_HEAD:docs/design/gig-poster-part1b.md`. NEVER run `gh api`.

## What main lacks
- Poster styles for the Nights tab -- grep: posterNights

## Files
- `src/modules/dancer-app/screens/nights/posterNights.css` (new; EVERY rule under `.dancer-app[data-look="poster"]`)
- `src/modules/dancer-app/screens/nights/NightsScreen.tsx` (import the css; class hooks; flag-gated empty-state change below)
- `src/modules/dancer-app/screens/nights/nightsUi.tsx` (class hooks on DateBlock / StatusPill only)
- `src/modules/dancer-app/screens/nights/__tests__/posterNights.test.tsx` (new)

## Build
1. 05A onto the EXISTING DOM: page title as `.ptitle` (44px ink), sections `nights-upcoming` / `nights-past` as `.sec` with `h3` + count in `em` (the count = the list length already in hand; add the `em` only when the flag is on), each `night-row` as `.nrow`, DateBlock as `.db` (ink weekday band, big day, month), name/place as `.nm`, StatusPill as `.st` (`.tk` ticket red, `.go` Going ink, `.went` mute), QR button (`night-qr`) as `.qrb` (52px, still the same button and handler), rate row as `.rate`, notes (`night-note`) in `--b-mute`, LevelVote and PartyChatCard readable (ink on stub, no white text on cream).
2. 05B empty (`nights-empty`) WHEN THE FLAG IS ON: the mockup's `.empty` block -- big "No nights <span>yet.</span>" and the line "Buy a ticket or tap &ldquo;Going&rdquo; on any night on the calendar and it shows up here &mdash; upcoming at the top, past ones below." NO "Find a night" button (owner rule, r2 v3). Flag off: today's EmptyState unchanged.
3. Prefer CSS on existing testids; add classNames where needed (harmless when off, rules are scoped). Do NOT edit shared components (`@/modules/organiser/ui`, `../blocks`, `../options/optionsUi`): style them from posterNights.css through Nights testids. `!important` only against an inline style you cannot touch.
4. Every state readable on paper: loading, error, NightsOff, upcoming-empty and past-empty lines, cancelled night, "Place to be confirmed" (`.tbc` italic). QR sheet opens in a portal: if it renders outside `.dancer-app`, leave it.
5. Import the css at the top of NightsScreen.tsx. No dark-mode override. Tap targets >= 44px in px. HTML entities in JSX.
6. Do NOT change data, order, links, words (except the flag-on empty state above), or which rows show. No "Show N older nights" unless it exists today.

## INVENTORY.md / coverage
posterNights.test.tsx, table-driven, reuse the shapes in `__tests__/goingShapes.ts`: flag on and off x (2 upcoming incl. 1 ticketed + 3 past, empty, only past, cancelled night, no venue). Assert: flag on shows counts in headings and the new empty words with NO find-a-night link; flag off shows today's empty state; every existing testid still renders with same text/href; `night-qr` still calls its handler on click. Real names: "Bachata Lounge" @ "Magdalen Hall", "WALK Friday Social" @ "Cocktail Club Canary Wharf".

## Do not touch
gigPoster.css, DancerAppShell.tsx, home/*, me/*, nightsModel.ts, useMyNights.ts, nightsGoing.tsx, NightTicketQr.tsx, partyChat*, organiser/ui, screens/blocks*, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` shows no error in the listed files (main has 3 known errors in ticketPickerB1.test.tsx: ignore those only); `npx vitest run src/modules/dancer-app/screens/nights` green (paste output); PR opened on the Branch above, body from the PR template, "Not verified: browser walk (planner runs it)".
