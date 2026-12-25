# Organiser one look, job 2 of 3: handover

Branch `feat/organiser-look`. Brief: `prototype/venue-find/BRIEF-job2.md`. No PR: brief rule 7 says "Do not open a PR"
(the worker prompt's checkpoint line says open one; the brief won).

## Done
- The drawn files are in their real paths: home (R4HomeMatch, R4HomeMore, R4Shell), My events (R4EventsMatch),
  tickets (R4TicketsV2, TicketList, PricesScreen), door (DoorLookV2, R4DoorInviteV2, R4Compare), team
  (R4TeamR2, AddSomeoneR2). Import paths changed; plus the edits listed below.
- Home offers "Set up payouts" only when a paid ticket exists (`fetchHasPaidTicket`, `r4/usePaidTicket.ts`,
  `paidTicket` in `r4HomeV2Model`). None, loading or a failed read = no card and no sold number. Half-finished,
  waiting, "needs more" and "payouts blocked" cards stay. Both home layouts pass the fact.

## Lines changed from the drawing, and why
- The `/all` page (`screens/EventPage.tsx`): NOT replaced by the drawn 90 lines. It redirects to the Every tab
  only for events that have the one event screen (`hasEditor`, shared with `EditorGate`). A festival's own series,
  and the editor switch off, keep the old page: the plain redirect led them back to where they came from.
- `R4TicketsV2` `TIX_BTN`: dark, not orange (the drawing predates job 1; the Stripe and draft cards use it).
- `R4EventsMatch`: the date-strip code looked for `.r4me-tile-old`, a class the drawing no longer uses (`wk-mute`).
- `R4Shell`: imports `../theme` (the one load order), not the two css files.
- `R4Team`: two exports dropped (knip).

## Changed on purpose by the drawing (tests updated to match)
- Home: the date is the big title and the event name is the small line; counts are number tiles; no "under the
  bell" wording or arrows on the two bottom buttons.
- My events: the page title is the event's name; "Or one date"; dates wrap as chips (no sideways strip);
  drafts' button reads "Delete".
- Tickets: arrows change event (the "Change night" box stays on the loading and error faces); tiles replace the
  money rows and progress bar. Prices: "Paid / It's free" chips replace the switch.
- Door: "Still to come" is a tile.
- Top bar: every organiser screen uses Home's bar classes (`switchPillV2.test.tsx` checks the classes).
- The look switch `organiserLookYou` no longer changes the R2 team screen.

## Not restyled (brief point 5)
Live sales, refunds, cancel and share, and add a ticket have no drawing and were not edited.

## Left for job 3
- You, account, page, switch, onboarding, handover, help, get paid, the Team line in You.
- **CI `perf-budget` > Lazy-only route CSS, before any PR:** compared with a local `npm run build` of `main`, this
  branch adds `NightBody`, `media`, `sessionSheet`, `venueAdd` and `week` to the lazy-only list and makes `p3` a
  stale allow-list entry (`look` also leaves the list). The local run does not match CI (main itself lists 26 "new"
  here), so read the CI log. Home now imports `NightTimeline` from `new/SheetSession`, so also check the first-load
  budgets: `check:bundle-budget` cannot run here (red on main too).

## Checks (2026-12-25)
- tsc (`tsconfig.app.json`): 0 errors under `src/`.
- `npm run test:unit`: everything passes except 18 tests in 5 `tests/` files (live database key or tool missing in
  this sandbox; none touches a changed file). knip, dancer-area isolation, mojibake, chunk cycles, app build: pass.
- Lint chain: 8 of 40 links red, the same count job 1 found red on `main`. eslint on the changed files has two
  findings more than before this job, both from drawn lines: `react-hooks/refs` (DoorLookV2) and
  `react-hooks/static-components` (R4EventsMatch). `npm run pre-ship` was not run.
- Real screens with made-up data, 390x844 light and 320 wide with the phone on dark: home, My events, weekly event,
  tickets tab, event tickets, prices, door, compare, team, add someone, door invite, event settings: no sideways spill, no page
  error, no orange filled button. Home "more" opened at both widths: no spill.

## Not verified
- A signed-in walk on a preview with real data, and any real save.
- The production switch values, CI jobs (no PR), side-by-side comparison of every case with `spec/page/`.
