# Handover: event page round 2 (claude/event-going-r2)

## Done
- New `bento/EventTopBoxes.tsx`: flyer left, date + city/promo, venue, then "Get directions" / "Add to calendar" boxes (emoji aria-hidden), share icon only (44px tap). Click sources `bento_quick_row` / `bento_quick_row:directions` kept.
- BentoPage: cover/date/city/venue/promo hidden from the grid and drawn by EventTopBoxes; old EventQuickActions and TapHintSticker deleted; bar never gets `directionsUrl`; no ticket link and no in-site ticketing = no bar (flag on and off); directions/calendar boxes hidden for past/ended/cancelled/paused.
- CoverBlock: own share icon removed. VenueBlock: "Something wrong?" removed (VenueFeedbackSheet file kept, now has no importer: check knip).
- RsvpBlock: signed out / guest / unfinished / no profile all show plain "I'm going"; reason only in the pop-up (AuthPromptModal or new GoingProfilePrompt); "first name shows here" line removed. goingIntent written only via new `AuthPromptModal.onBeforeNavigate` (Sign in / Create account tap); any close stores nothing.
- LevelRatingPrompt: fixed title "Dance level at the Social".
- Tests updated/added: EventTopBoxes, whosGoingBox, VenueBlock.venueAdd, primaryKindNight (no ticket = no bar), primaryKind.

## Left
- `scripts/screen-check.event-r2.cases.mjs` NOT written; no screen-check run.
- No browser walk at 320/390/768/1280. Top boxes use existing BentoTile blocks inside fixed-height slots, so tile colours/type sizes are NOT matched to spec JSON yet (mockup: #1a2e2a tile, 24px day number, 9px labels, 17px venue name).
- INVENTORY.md not written. Share icon position (absolute above the area) unchecked visually.
- knip, lint, check:mojibake, pre-ship not run. Specs for pop-up closed-stores-nothing (RsvpBlock level) not added.
- No PR opened (gh pr not available in this run).

## Next steps
1. Walk it in the browser, fix layout; restyle Date/City/Venue blocks to mockup CSS.
2. Write screen-check cases from `origin/brief/event-going-r2:docs/design/event-going-r2/spec/_index.json`.
3. Run lint, knip, check:mojibake; open PR with the labelled body.

tsc run: `npm run typecheck` 0 errors on the working tree before commit.
