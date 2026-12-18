# Handover: event page round 2 (claude/event-going-r2) -- PARTIAL (job 4, finish3.md)

## Done (job 4)
- Fix 1 unfinishedText(viewer.missing) in RsvpBlock (WhosGoingFacts takes `viewer`); table test over every 1- and 2-field gap.
- Fix 2 saving: count = peopleCount and no own face while busy (owner: match the mockup); rsvpBlock.test saving case.
- Fix 3 headings -mx-2 (RsvpBlock, placeholder, GroupChatBlock, LevelRatingPrompt): x 0 / width 390 at 390.
- Fix 4 EventShareButton via GlobalLayout headerActions (breadcrumb row); removed from EventTopBoxes.
- Fix 6 FinishedNightCard only with a next night (Who went box already says it is over).
- Fix 7 venue null when no name and no address; EventTopBoxes drops the empty cell; tests.
- Fix 9 EventQuickActions mocks removed; TapHintSticker allowlist lines removed (isolation OK).
- Owner exceptions written in scripts/screen-check.event-r2.cases.mjs (font, TICKETS, tiles links, heading margin).

## Left (exact next steps)
1. Fix 5 everyone-sheet-23: every row sits 139px higher than spec (uniform), so look at EveryoneGrid.tsx sheet height / top (max-height vs the spec's sheet top ~190 at 390x844), not scroll. Re-run `--case everyone-sheet-23`.
2. Fix 8 stage sold-out, not-on-sale-yet, choose-a-night, checking-tickets (VITE_ENABLE_PUBLIC_TICKETING + VITE_ENABLE_EVENT_SHEET_BAR, answer the probe in bento/InSiteTicketProbe.tsx) and guest-tapped (preload's fake /auth/v1/user must answer anonymous); full-page scroll to show the whole Who's going box.
3. Fix 4 check: the -my-[11px] -mr-[6px] on EventShareButton was set to land on spec 340,114; screen-check shows no share diff at 390, but re-walk 320/768/1280.
4. Full screen-check run on all cases, browser walk 320/390/768/1280, knip, npm run lint, test:unit, pre-ship; fill PR #3486 body from event-going-r2-pr-body.md (gh not used here).
