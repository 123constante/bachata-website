## Verified on real data
- Shapes surveyed: prod (read-only SELECT of event_view_p5 snapshot_compat, 300 public series): top-level and event/venue/occurrence key shapes; lifecycle_status is null (251), live (35) or ended (14), never "active", so the fixture uses "live"; venues carry transport_json.nearest_stations and gallery_urls; ticket_url + whatsapp_link both present on live series. The screen-check fixture (scripts/screen-check.event-r2.cases.mjs) is built on that shape with fake texts.
- Checks run: screen-check, 25 of 30 spec cases staged (run below); npx tsc --noEmit 0 errors; vitest on src/modules/event-page, src/components, rsvpBlock, eventRsvp.today, ticketLeadPage.matrix, eventPageLevelRating: 146 files, 2374 tests green after the DateBlock test update; check:mojibake clean; eslint on touched files: 0 new errors (4 react-hooks/set-state-in-effect errors are on untouched lines of LevelRatingPrompt.tsx and BentoPage.tsx).
- NOT verified: full npm run test:unit, npm run lint chain, knip, pre-ship; the 4 ticket-bar cases and guest-tapped (not staged); Vercel preview not opened (no token in this run).
## Phone QA
- Sizes checked: 390x844 (screen-check, every staged case), 320, 768 and 1280 (browser walk with a long title, long venue name and long address).
- Walked: event page top boxes, Group chat, Who's going, I'm going pop-ups (signed out, unfinished, no profile), everyone sheet, saving / save failed / load failed, ended, cancelled, paused. Long venue name wraps, address clamps to 3 lines, share icon sits above the boxes and covers nothing at all four widths.
- Not verified: a real phone; the 4 ticket-bar states; the guest (anonymous) pop-up.

### Screen check (final run, 2026-12-18, `node scripts/screen-check.mjs scripts/screen-check.event-r2.cases.mjs --spec <spec dir>`)
Coverage: 25 of 30 spec cases staged. Exit 1. Differences left in every case (each is a page fact, not hidden):
- Font: the site's Inter vs the mockup's Libre Franklin makes "18", "DECEMBER", the emoji and the chat button 2-4px narrower/wider (no webfont added without the owner).
- Full-bleed headings: the mockup draws Group chat / Who's going / Dance level headings across 390px; the page keeps them inside its 8px side padding (text centred the same).
- Tiles stay links/buttons (flyer viewer, date, city page, venue page): extra a.relative / button.relative.
- TICKETS bar line height (EventStickyActionBar.tsx, not edited per brief).
- Pop-ups: the close is the shared dialog's icon button, not a text "\u2715" (ui/dialog.tsx is shared, not edited).
- Saving: the page adds you to the count while saving (optimistic), the mockup keeps 7. Your own face without a photo renders 20px with "Y". "Try again" keeps a 44px tap target. Cancelled date tile stays dimmed (AA floor). Everyone-sheet cards are links (open profiles).
Not staged: sold-out, not-on-sale-yet, choose-a-night, checking-tickets (in-site ticketing bar states) and guest-tapped (an anonymous session: the runner's fake /auth/v1/user always answers a normal user).
