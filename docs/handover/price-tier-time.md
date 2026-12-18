# Handover: early bird price tiers get a time of day (dt_489e4b5ed1f7)

Branch `claude/price-tier-time`, base origin/main 9227a54. Brief: brief/price-tier-time
`docs/briefs/BRIEF-price-tier-time.md` (Brief-version 2). Inventory:
[`price-tier-time-inventory.md`](price-tier-time-inventory.md) (33 of 35 items covered).

## Done
- `EarlyBirds.tsx`: `Bird = { price, until, time }` (time "HH:MM", default 23:59). NEW `birdToInstant` /
  `instantToBird` (old `untilToInstant` / `instantToUntil` untouched for the Ways-in guide and summary).
  23:59 = the same instant as before (next-day 00:00 London); other times = that London minute; a minute the
  clocks skip (March) is refused; `wantedOf` sorts by instant and refuses two tiers at one moment.
- Tier cards per the frozen mockup: "Early bird N" + red Remove, £ price, Until + Time side by side,
  "The whole of <day> counts." at 23:59, per-card errors (no date / passed / no such time / same moment),
  price >= main warning per card, "Running now" tag + locked fields for a started tier, "What buyers pay" ladder,
  3-is-the-most hint. Done is off while a card has a problem; typed values are never cleared.
- `TicketSheetV2.tsx`: sameDay shortcut removed. A stored step keeps its exact instant only while the sheet shows the
  same date AND time for it, so an untouched tier (legacy 00:00 included) sends nothing and a time-only edit sends one
  step change. A new or moved step in the past is refused before any write. Server refusals (out_of_order,
  same_price, step_in_past, time_does_not_exist) already map to plain lines via `stepReasonMessage`: reused.
- `useWaysInGuideSave.ts`: the guide's early bird keeps its instant (`instantToBird`).

## Decisions to check (owner)
1. Saved-before hint NOT built: every whole-day tier, old or new, is stored as next-day 00:00, so a legacy tier
   cannot be told apart without a DB change (brief: no DB change). Both show "The whole of <day> counts."
2. Short day names ("Sat 20 Mar, 11:59pm") per the frozen mockup break the organiser G1 guard (full names only):
   EarlyBirds.tsx is exempted in `consistency.matrix.test.tsx` beside the existing ticket-list exemption.
3. Locks on an UNSOLD ticket with a started step: a tier whose end or whose price has started is locked; the tag
   "Running now" only when its price has started and its end has not. A sold ticket already shows coming tiers only.
4. Files beyond the brief's list (needed): useWaysInGuideSave.ts, slice17d / waysInRebuildWiring tests (dates
   that are now in the past; old shape), consistency.matrix exemption.

## Verified
- Unit: `src/modules/organiser` 600 files / 18625 tests green; `src/modules/organiser/p3` re-run after the last edit green.
- New tests: helpers (23:59, 00:00, other time, March gap, October overlap, legacy 00:00, same moment, sort by instant,
  empty time, 4th tier), writeTicket (untouched legacy + timed send nothing, time-only edit = one step, started tier
  cannot move, past refused), card states (none / one / three / mistakes / started).
- tsc run on the final commit: 0 errors. check:mojibake clean.
- Screen check 390x844 (component rendered to static HTML, Chromium): No tiers / One / Three / Saved before /
  Mistakes / Already started; no horizontal scroll; field boxes match spec (Until 177x52, Time 147x52, tier 358 wide).

## Not verified
- Real-data shape survey (Supabase) not run in this session.
- Browser walk inside the live app (organiser login) not done; only the component at 390x844.
- PR not opened: this worker may not use `gh api` and porcelain is refused. Open from the branch.
- CI jobs not run locally beyond unit tests, tsc, mojibake; `npm run pre-ship` / `/code-review` not run.
- Admin app not inventoried (out of repository scope).
