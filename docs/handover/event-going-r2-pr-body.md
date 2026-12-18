## Verified on real data
- Shapes surveyed: prod (read-only SELECT of event_view_p5 snapshot_compat, 300 public series, job 3): lifecycle_status null (251) / live (35) / ended (14); venues carry transport_json.nearest_stations; ticket_url + whatsapp_link both present on live series. Unfinished profiles: the pop-up now names the fields really missing (first_name / based_city_id / dance_role / avatar_url, every 1- and 2-field combination tested). The screen-check fixture (scripts/screen-check.event-r2.cases.mjs) is built on that shape with fake texts.
- Checks run: npx tsc --noEmit 0 errors; vitest src/modules/event-page, src/components, tests/client: 4231 passed; new tests fail on the unfixed code (unfinished words 11 fail, saving count 1 fail, venue hide 1 fail); check:dancer-area-isolation OK; check:mojibake; screen-check full-page / ended / everyone-sheet-23 re-run after the fixes.
- NOT verified: full npm run test:unit, npm run lint chain, knip, pre-ship; screen-check not re-run on all 25 staged cases after the job 4 fixes; 5 cases still not staged (sold-out, not-on-sale-yet, choose-a-night, checking-tickets, guest-tapped); Vercel preview not opened (no token).
## Phone QA
- Sizes checked: 390x844 (screen-check full-page, ended, everyone-sheet-23 after the job 4 fixes); 320, 768, 1280 from job 3 only (not re-walked after the share icon moved).
- Walked: event page top boxes, share icon on the breadcrumb row, full-width headings, Who's going (saving keeps the old count), ended night without the finished card.
- Not verified: a real phone; re-walk at 320/768/1280 after job 4; the ticket-bar states; the guest (anonymous) pop-up.

### Screen check (job 4, 2026-12-18)
Coverage: 25 of 30 spec cases staged (target 30). After job 4: full-page exit 0 apart from 3 heading `margin` lines (now excepted: full-bleed by negative margin, x/width match); ended likewise.
Owner exceptions (2026-12-18): ONE font exception (Inter vs Libre Franklin: fontFamily and the text widths it causes); TICKETS line height; tiles stay links. Also accepted as is: dimmed cancelled date tile, pop-up close is the shared dialog icon, "Try again" 44px.
Fixed in job 4: unfinished-profile words follow viewer.missing; saving keeps the pre-tap count and no own face; headings full width; share icon on the breadcrumb row (GlobalLayout headerActions, 20px icon, 44px target); finished card only when it carries a next-night link; no venue name/address hides the venue box.
Left: everyone-sheet-23 ("23 going" y 63.7 vs 202.7: every row is offset by the same 139px, so the sheet is placed/sized taller than the spec, not scrolled); 5 unstaged cases.
