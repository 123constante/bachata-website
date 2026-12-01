Branch: claude/gig-poster-s7-home-plain
Size: 4 files, 400 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1b, slice S7 -- plain Home (no ?o=) in the poster look (flag OFF)

S3 (website#2632) draws the after-pay Home (`/app/home?o=<order>`) as a poster. Without `?o=`, Home still renders the dark Layout C body (`HomeCView`) on the paper shell, so "Hi <name>" is white on cream and "Pre-party..." is dark on dark. This slice draws plain Home as mockup sections 02 / 03 / 03B. Flag off = Home exactly as today.
Read this brief with `git fetch origin brief/gig-poster-s7-home-plain && git show FETCH_HEAD:docs/briefs/gig-poster-s7-home-plain.md`. Spec (CSS + markup VERBATIM): `git fetch origin brief/gig-poster-s5-me && git show FETCH_HEAD:docs/design/gig-poster-part1b.md`. After-pay spec (hero, stubs CSS): `git fetch origin brief/gig-poster-s2-stubs && git show FETCH_HEAD:docs/design/gig-poster-part1.md`. NEVER run `gh api`.

## What main lacks
- A poster view for Home without an order -- grep: PosterHomePlain

## Files
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx` (new)
- `src/modules/dancer-app/screens/home/poster/posterHomePlain.css` (new; EVERY rule under `.dancer-app[data-look="poster"]`)
- `src/modules/dancer-app/screens/home/HomeScreen.tsx` (wiring only)
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx` (new)

## Build
1. Wiring (HomeScreen.tsx, `HomeBodyView`): when `GIG_POSTER_ENABLED && flags.publicTicketing && !TICKET_TEASER_ENABLED` and NOT `posterAfterPay`, render `<PosterHomePlain .../>` (lazy, `lazyWithRetry` + `Suspense fallback={null}`, like PosterHome) instead of HomeCView / HomeBView / HomeAView. Pass what HomeCView gets today: profile, went, night (`going?.hero`), goingCount, focusLoading, alerts, rate node. `posterAfterPay` and flag-off paths unchanged.
2. Data: reads Home already does, PLUS `useMyNights()` (screens/nights/useMyNights.ts; same React Query cache as the Nights tab, no new DB call shape) for the stamps wall only. Ticket = `useTicketCard()` (no `?o=` = upcoming tickets); stubs = `<PosterStubs/>` (S2). Profile line = the same `profileProgress(...)` homeOptionB.tsx / PosterHome use (import, never copy).
3. Cases (port mockup markup and CSS exactly):
   - 02 upcoming ticket (`useTicketCard` kind `tickets`): hero (`.kick` "<weekday words> &middot; <in N days>" from the existing helper that builds `HeroNight.inDays` / the date words TicketCard uses; `.ename` (`long` when > 40 chars); `.when` full weekday date; `.where` only if an existing read gives the venue) + PosterStubs. No Booked stamp.
   - 02 without a ticket but a Going night (`night` set): same hero from `night` (name, inDays, place) + "Open the night" poster `.btn` to `night.href` (fallback Nights path), no stub.
   - 03 nothing planned, has history (went > 0): `.hist` block: kick "Your dance history"; `.last` box = most recent past night from useMyNights (`nn` name, `ww` full weekday date, `vv` venue if set) with the `rate` node inside `.rt` when rate is non-null; `.tally` = `went` big number + "nights out" + "<n> this year" (count past nights whose London date is this year; show it ONLY if useMyNights returns the full past list -- check its limit; else omit); `.wall` stamps = one `.sm` per past night (day + 3-letter month), max 13 then a `.sm.more` "+N" linking to Nights ("See all N" in `.wh`). NO "Your organisers" block (no data source; owner told). Then the `.spot` "Your next ticket lands here" / "Buy one on the calendar and its QR shows up on this spot."
   - 03B brand new (went 0 or null and no past nights): tally 0 in `--b-dim`, `.wall.empty-w` with 7 empty `.sm.void` outlines and "Your first night out will show here.", then `.spot`.
   - All cases after the top: ONE profile line (`.nudge.slim` when progress < 100, full `.nudge` with "Finish profile" for brand new < 50%, none at 100), then `.plans` rows that Home C already shows: "N more plans" (goingCount > 1) to Nights, nights attended row (02 only), Share my page / Preview my page (same PAGE_PATH logic as homeOptionB). Use the same words homeOptionB uses where the mockup and today agree; mockup words where the mockup adds a line.
   - `focusLoading` / ticket `loading`: plain poster skeleton line `role="status"` "Loading&hellip;", never dark.
4. Leftover cards on Home must be readable on paper: `alerts` (paused banner, linked notice), MatchAskCard, HomeRaffleWin, RateNudge (`rate-nudge`), ClaimCard/NoProfileWayOut, HomeBLoading/HomeBError. Style them from posterHomePlain.css through their testids (grep them); do NOT edit those components.
5. NO search, NO calendar button on Home (top bar has it), NO start time, NO after-party box. Tap targets >= 44px in px. HTML entities in JSX. No dark-mode override.

## INVENTORY.md / coverage
PosterHomePlain.test.tsx, table-driven: 02 ticket (1 ticket and 3 tickets folded), 02 Going night no ticket, 03 history (went 14, 20 past nights -> 13 stamps + "+7"), 03 history with rate node, 03B brand new (went 0, no nights), ticket loading, profile 100% (no nudge), profile 20% (full nudge). Each row asserts: hero present/absent, QR count, `.hist`/`.wall`/`.spot` present/absent, stamp count, nudge kind, NO search input, NO organisers block. Wiring rows: flag on + no `?o=` -> PosterHomePlain; flag on + valid `?o=` -> PosterHome; flag off -> old Home. Mock useTicketCard and useMyNights. Real shapes: "Bachata Lounge" / "All Activities + Party", "WALK Friday Social" / "WALK General entry", 1 line per order.

## Do not touch
PosterHome.tsx/.css (S3), PosterStubs.tsx/.css (S2), gigPoster.css / DancerAppShell.tsx (S1), homeOptionB.tsx, homeTicket.tsx, RateNudge.tsx, MatchAskCard.tsx, claimCard.tsx, homeRaffleWin*, useTicketCard.ts, useMyNights.ts, nights/*, me/*, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npm run typecheck` shows no error in the listed files (main has 3 known errors in ticketPickerB1.test.tsx: ignore those only); `npx vitest run src/modules/dancer-app/screens/home` green (paste output); PR opened on the Branch above, body from the PR template, "Not verified: browser walk (planner runs it)".
