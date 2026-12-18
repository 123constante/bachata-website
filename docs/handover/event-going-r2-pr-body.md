## Verified on real data
- Shapes surveyed: prod (read-only SELECT of event_view_p5 snapshot_compat, 300 public series, job 3): lifecycle_status null (251) / live (35) / ended (14); venues carry transport_json.nearest_stations; ticket_url + whatsapp_link both present on live series. Unfinished profiles: the pop-up names the fields really missing (every 1- and 2-field combination tested). Ticket rows staged on the ticket_types_public_v2 shape (on_sale / sold_out, remaining null = per-night type). The screen-check fixture is built on that shape with fake texts.
- Checks run: npx tsc --noEmit 0 errors; vitest src/modules/event-page 582 passed; check:mojibake clean; screen-check all 30 cases (15 match, 15 differ, listed below); share icon walk at 320/390/768/1280 incl. a long title.
- NOT verified: full npm run test:unit, npm run lint chain, knip, pre-ship; 15 screen-check cases still differ; Vercel preview not opened (no token); a real phone.
## Phone QA
- Sizes checked: 390x844 (all 30 screen-check cases, PNGs looked at); 320, 768, 1280 share icon walk.
- Walked: everyone sheet with 23 people opens at its title; ticket bar sold out / not yet / choose a night / checking; guest (anonymous) pop-up; share icon covers nothing.
- Not verified: a real phone; bottom ~10px of the share icon's 44px tap target sit under the title box (GlobalLayout z-order, shared, not fixed here).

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
