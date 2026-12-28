# Venues list drawing: build notes

Drawing only. Made-up data (`data.ts`); nothing is fetched or saved. Never part of the live build.

- Screen files that move into the app unchanged: `screens/VenuesScreen.tsx`, `screens/venues.css`.
- Wiring that stays here: `main.tsx` (real site header and footer, case picker under the footer), `mockAuth.tsx`
  (signed-out visitor), `stub.ts` (no request leaves the page).
- Build and screenshots (on the Dell): `node prototype/venues-list/build.mjs <out>` then
  `node prototype/venues-list/shoot.mjs <out>` (390x844 and 320 wide; prints spill, heading lines, footprints).
- For the build job: the screen takes one row per venue with every event day (`events`), today's London date,
  and the "Tell us" form as a prop. Area and date live in the address (`?area=West&date=2026-12-31`).
- Not drawn from choices12: the "Example date" tags (all data here is made up) and the mockup's own form; the
  "Tell us" form is the site's real ListingRequestForm on its white panel, as on the live page.
- The date strip pins with a fixed copy drawn on `<body>` (the page wrapper breaks `position: sticky`).
