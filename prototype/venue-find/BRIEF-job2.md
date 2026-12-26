Brief-version: 2
Branch: feat/organiser-look
Size: 18 files, 3500 lines

# Organiser one look, job 2 of 3: home, events, tickets, door and team screens

The owner approved the drawing in `prototype/venue-find/` ("build this", 2026-12-25). The drawn files ARE the
app: move each into its real path. Never rewrite a drawn screen and never build from the screenshots.
Job 1 (shared styles, words, create and event-editor screens) is done on this branch.

## Read first
- `docs/handover/organiser-one-look-job1.md`: where the styles live and what job 1 left.
- `prototype/venue-find/vite.config.ts`: `SWAPS` maps each drawn file to the real file it replaces.
- `prototype/venue-find/spec/page/`: one PNG and one JSON (exact CSS, sizes, text) per case. Open only the
  case you are porting.
- `fake.ts`, `batch2.tsx`, `look.tsx`, `main.tsx`, `Fixture.tsx`, `clock.ts` are mockup-only. Never move them into `src/`.

## What main lacks
- extends: the home and events screens use the drawn layout -- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- extends: the ticket, price, door and compare screens use the drawn layout -- src/modules/organiser/p3/r4/R4TicketsV2.tsx
- extends: the team screens use the drawn layout -- src/modules/organiser/p3/r4/R4TeamR2.tsx
- extends: Home hides "Set up payouts" until a paid ticket exists -- src/modules/organiser/p3/r4/r4HomeV2Model.ts

## What to build
1. Port the screens in `## Files`, one commit per group (home, events, tickets, door, team). Keep real behaviour,
   data calls and test ids. Keep the drawn lines as they are: only fix import paths. A script refuses the PR if a
   `*Screen*.tsx` file rewrites its drawn file (at most 2% of drawn lines changed, 15% added).
2. Replace mockup-only values in a drawn file with the real data main uses, as job 1 did.
3. Styles stay in `p3/theme/oneLook.css` and `week.css`. No `!important`. Do not add weight to rules to win ties.
4. Home "Set up payouts" (own commit, with tests):
   - "A paid ticket exists" = `ticket_types.price_pence > 0` for any of the series ids that `organiser_home_v1`
     gives the chosen page. Direct select as `fetchSeriesTypes` does (`tickets/ticketsApi.ts`), limit 1.
     Ended series are in that id list and count.
   - With no paid ticket, Home shows no "Set up payouts" and no "Turn on ticket sales" card. It shows the card
     it would otherwise show (tonight, next event, last night, add), with no "tickets sold" number.
   - Only the not-started state is hidden. Half-finished, waiting, "needs more" and "payouts blocked" cards stay.
   - While the paid-ticket fact is not loaded, or its read fails, show no set-up card.
5. A panel with no drawing (live sales, refunds, cancel and share, add a ticket) gets the same style. If one
   cannot match, leave it and say so in the report.
6. Do not touch raffle screens, public pages or admin screens. Job 3 ports you, account, page, switch, onboarding,
   handover, help, get paid and the Team line in You.
7. Push `feat/organiser-look` after each commit. Do not open a PR, merge or deploy. Do not delete `spec/`.
8. Write `docs/handover/organiser-one-look-job2.md` (done, changed on purpose, left for job 3, checks).

## Rules
- Always light, also with the phone set to dark. Dark main button, no orange filled button. Orange words stay.
  Red text for Cancel and Delete. The scanner camera box stays dark.
- Typed input is never lost on an error, Close or Back.
- Nothing spills sideways at 320 wide.
- Save code and request payloads stay the same. Run the tests for every save you move, before and after.
- Before the last push: type-check (`tsconfig.app.json`), lint, unit tests, `vite build`, knip.
  `p3Theme.contrast.test.ts` must pass.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: AuthGuard still sends the person to sign-in; the door invite link works as on main.
- No signal: the one standard error design; typed input stays in the box.
- Reload or Back: same place as today.
- Second save: save code unchanged.
- Account type: viewer and door helper see and can do the same as today.
- Off or not loaded: Home shows no set-up card (point 4); other loading states show what main shows, in the new style.

## Prototype checklist
- [ ] Home and Home "more" as drawn
- [ ] My events and the event page as drawn
- [ ] Tickets, ticket list and prices as drawn
- [ ] Door scanner look, door invite and Compare as drawn
- [ ] Team and Add someone as drawn

End your report with a tap table (button | destination | prototype/OLD). Any OLD row means not done.

## Files
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/R4HomeMore.tsx
- src/modules/organiser/p3/r4/R4Shell.tsx
- src/modules/organiser/p3/r4/r4HomeV2Model.ts
- src/modules/organiser/p3/r4/R4EventsMatch.tsx
- src/modules/organiser/p3/screens/EventPage.tsx
- src/modules/organiser/p3/r4/R4TicketsV2.tsx
- src/modules/organiser/p3/tickets3/TicketList.tsx
- src/modules/organiser/p3/screens/PricesScreen.tsx
- src/modules/organiser/p3/door/DoorLookV2.tsx
- src/modules/organiser/p3/r4/R4DoorInviteV2.tsx
- src/modules/organiser/p3/r4/R4Compare.tsx
- src/modules/organiser/p3/r4/R4TeamR2.tsx
- src/modules/organiser/team/AddSomeoneR2.tsx
