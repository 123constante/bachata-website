# Handover: event page round 2 (claude/event-going-r2) -- PARTIAL

## Done
- Red CI fixed by updating tests to the frozen design (not by weakening intent):
  - `ticketLeadPage.matrix`: the old quick-actions row is gone; the same Directions / Calendar / Share facts are now read from the top boxes. The Get directions box no longer depends on the ticket shape; no ticket link + no in-site ticketing = no bar (was a "directions" bar).
  - `rsvpBlock`: first-name hint line is gone; every viewer sees the plain "I'm going"; new specs: each viewer's tap opens the right pop-up and saves nothing, closing stores no intent, intent is stored only on Sign in.
  - `eventRsvp.today`: gated-profile case now expects a BUTTON that opens a dialog; 16 snapshots updated (plain button, "Dance level at the Social" heading).
- Date / City / Venue blocks restyled to the spec numbers (9px labels at 0.08em, 24px/800 day, 13px city, 17px/800 venue name #eadfc4, 9px uppercase address and walk line, venue photo fills the tile, no overlay); top slots restyle only their own shell to #1a2e2a / 1px #2b3f3a / 18px radius / no shadow.
- Deleted unused `ShareButton.tsx`, `VenueFeedbackSheet.tsx` (+ its own test).
- `npm run typecheck`: 0 errors. `check:mojibake`: clean.

## Left
- `scripts/screen-check.event-r2.cases.mjs` NOT written, screen-check NOT run (needs the event snapshot RPC fixture, `event_view_p5`; see tests/e2e-attic/cancelled-occurrence-proof.spec.ts for a shape).
- No browser walk at 320/390/768/1280; share icon position (absolute above the area) unchecked visually. City flag stays the flagcdn SVG, not the emoji in the spec (Windows reason in CityBlock.tsx): expected screen-check exception.
- INVENTORY.md not written. knip, `npm run lint`, pre-ship not run.
- Full unit run (after the DateBlock test fix): 5 files fail, none from this work: eventViewCompat, latestEvents, occurrenceProgram, publicEventPageLineup (contracts, need a live database) and integrityCouldNotRun (typescript does not resolve in the sandbox temp repo).
- PR #3486 body not edited (gh unavailable): body text goes in docs/handover/event-going-r2-pr-body.md.
