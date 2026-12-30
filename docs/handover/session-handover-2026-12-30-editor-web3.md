# Handover: Website 3, more classes / book first / from this date on

Branch `claude/retire-editor-web3`, PR #3925 (open, PARTIAL). Brief: `docs/briefs/retire-editor-web3.md` on branch
`brief/retire-editor-web`. Ticket dt_8e9acadfcbbf.

## Done
- Drawn files copied over the live ones in the first commit; states and data live in `p3/v2/DateAsks.tsx`.
- C (add classes) and D (book first) are wired, unit-tested and walked at 390x844 and 320x640.
- E ("Which dates?"): price, time and venue saves are wired and unit-tested. Time is walked end to end.
- Tests: `p3/v2/__tests__/retireEditorDates.test.tsx` (19).

## Open, in order
1. **Price has no way in.** `NightBody.tsx` has `priceViaTickets = flags.waysInV2 && nightOnSale.length === 0`. When it is true the
   Tickets chip and "This night's price" open Tickets. When it is false the sheet shows online tickets, whose night prices are not
   `passes`. So the door price form, the only one that sends `occurrence.set_override {passes}`, is never shown on the live switches.
   `NightBody.tsx` is not in the brief's file list: the owner decides whether it may change, and where the button goes.
2. Walk "Which dates?" for a venue. The fake has no `organiser_venue_change_check_v1`, so the walk stops at today's venue check: add an answer.
3. Walk the states left: weeks-none, weeks-loading, from-price, from-price-on, from-venue, from-saving, from-error.
4. One `/code-review` round (screens with saves). Not run.
5. `npm run build`, bundle budget, first-load requests, smoke specs. Not run.
6. Put `docs/handover/editor-web3-pr-body.md` into PR #3925: `gh pr edit` is refused in cloud sessions and the ticket forbids `gh api`, so the PR still has its old text. Add the preview URL.

## Good to know
- The walk is in `docs/handover/editor-web3-walk.spec.ts.txt`. Copy it to `tests/e2e/`, start `npm run dev` on port 4173 with the
  `VITE_ENABLE_*` list from `prototype/retire-old-editor/vite.config.mjs`, set `WALK_OUT`, run it, then delete it again
  (a spec left in `tests/e2e` fails `e2eSpecCoverage`).
- An organiser's "from this date on" venue save keeps every date's own venue, the chosen date's too. So when the chosen date has its
  own venue it is set in the same all-or-nothing call.
- Dry runs are sent without a version and with a new key; the real save goes through `useSaveNow`, which keeps its key for a retry.
- `.githooks` are not executable in the cloud clone, so the pre-push gate did not run.
