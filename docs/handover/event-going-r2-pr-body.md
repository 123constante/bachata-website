## Verified on real data
- Shapes surveyed: prod (read-only SELECT of event_view_p5 snapshot_compat, 300 public series, job 3): lifecycle_status null (251) / live (35) / ended (14); venues carry transport_json.nearest_stations; ticket_url + whatsapp_link both present on live series. Viewer shapes for the pop-up: no profile, unfinished (every 1- and 2-field gap), finished or not-yet-known refused by the server as profile_incomplete (job 6 blocker, table test). Ticket rows on the ticket_types_public_v2 shape. Job 6 walked /organisers, /venues, /dancers, /tonight at 390 against prod data (anon key, read only) before and after the GlobalLayout z-20 change.
- Checks run: npm run typecheck 0 errors; vitest src/modules/event-page + src/modules/going + src/components/layout + tests/client/rsvpBlock 985 passed (new blocker test failed on the unfixed code first: 2 failed, then 49 passed); check:mojibake clean; knip: no finding in a file this PR touches; screen-check all 30 cases, 29 match, 1 differs (cancelled date colour, below); share tap target hit test before/after.
- NOT verified: full npm run test:unit (ran over 10 minutes, stopped; the touched areas pass); npm run lint chain has 6 failing links, none naming a file this PR touches (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid: organiser and test files); pre-ship; Vercel preview not opened (needs owner: Vercel token); a real phone.
## Phone QA
- Sizes checked: 390x844 (all 30 screen-check cases); 390 walk of /organisers, /venues, /dancers, /tonight before/after the GlobalLayout change; job 5: 320, 768, 1280 share icon walk.
- Walked: cancelled night shows the Dance level heading above the badge; no TICKETS bar while the page loads; own face is an empty photo placeholder (tapped-going, ended-went); share button's full 44px target is tappable (bottom edge was under the title); on the 4 other GlobalLayout pages no layout box moved and no breadcrumb-row hit changed (only animated header/hero elements differ between runs).
- Not verified: a real phone; the cancelled night date "18" is a dimmer colour than the mockup (accepted as is by owner 2026-12-18, not excepted in the runner).

### Visible differences for the release line (kept on purpose)
- Cancelled and paused nights keep the old CANCELLED / PAUSED banner: information the mockup does not show.
- Unfinished / no-profile viewers keep the old site-wide "Finish your profile" banner (AppChrome, every live page).
- The going list loading on a loaded page keeps the TICKETS bar (the bar never waits on the going list; it hides while the page loads).

### Screen check (job 6, 2026-12-18)
Coverage: 30 of 30 cases staged; 29 match. Left: cancelled `span.big "18"` colour (dimmed date tile, owner accepted). Exceptions added with reasons in scripts/screen-check.event-r2.cases.mjs: *-tapped pop-up y (Inter wrap), Sign in / Create account tone, AppChrome profile banner + share x, unfinished-tapped words follow the missing fields, saving / save-failed / load-failed (Inter, 44px owner), sold-out strip, You're going / You went width (Inter), loading TICKETS, CANCELLED / PAUSED banners.

### Screen check (job 4, 2026-12-18)
Coverage: 25 of 30 spec cases staged (target 30). After job 4: full-page exit 0 apart from 3 heading `margin` lines (now excepted: full-bleed by negative margin, x/width match); ended likewise.
Owner exceptions (2026-12-18): ONE font exception (Inter vs Libre Franklin: fontFamily and the text widths it causes); TICKETS line height; tiles stay links. Also accepted as is: dimmed cancelled date tile, pop-up close is the shared dialog icon, "Try again" 44px.
Fixed in job 4: unfinished-profile words follow viewer.missing; saving keeps the pre-tap count and no own face; headings full width; share icon on the breadcrumb row (GlobalLayout headerActions, 20px icon, 44px target); finished card only when it carries a next-night link; no venue name/address hides the venue box.
Left: everyone-sheet-23 ("23 going" y 63.7 vs 202.7: every row is offset by the same 139px, so the sheet is placed/sized taller than the spec, not scrolled); 5 unstaged cases.

### Screen check (job 5, 2026-12-18)
Coverage: 30 of 30 spec cases staged. Match (15): full-page, nobody-yet, one-person, everyone-sheet, everyone-sheet-23, signed-out, pop-up-closed, guest, ended, other-chat, no-chat-link, no-ticket-link, not-on-sale-yet, choose-a-night, checking-tickets.
Differ (15): tapped-going 7, signed-out-tapped 7, guest-tapped 7, unfinished 7, unfinished-tapped 12, no-profile 7, no-profile-tapped 11, saving 1, save-failed 1, loading 1, load-failed 4, ended-went 6, cancelled 6, no-names-now 3, sold-out 3 -- details and next steps in docs/handover/event-going-r2.md.
Fixed in job 5: everyone sheet opened scrolled 139px (focus on Close scrolled it; now preventScroll); sheet card line height; 5 cases staged; guest cases really anonymous now (the old reload step was undone by the runner's init script).
New exceptions: sheet cards are profile links (owner: tiles stay links); pop-up close is the shared dialog icon (owner); the quiet ticket bar uppercases its word with CSS; header search under the sheet's backdrop (stand-in).
