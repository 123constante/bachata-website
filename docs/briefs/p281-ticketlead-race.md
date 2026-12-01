# P281: fix the ticketLead matrix race that turned main red

Size: 1 file, 10 lines

## Why
Main run 46708701393 (Unit & Contract Tests, head b618fbc0, 2026-12-01 17:55Z) failed one test:
`src/modules/event-page/bento/__tests__/ticketLead.matrix.test.tsx > onTicketingLive and JSON-LD offer URL: ours when live, hers otherwise > mixed nights: this night (o1) open hides link`
with `expected false to be true`. The commit (#2683, /djs person template) does not touch event-page code; the
previous main run on f763b000 passed. This is a test race, not a product bug.

The test (around lines 141-152) waits for `buy-in-site` to render, then reads `seen[seen.length - 1]` synchronously.
`onTicketingLive` is called from an effect, so the button can be in the DOM before the callback with `true` has run.
The last value seen is then still `false`.

## Do (branch `claude/p281-ticketlead-race`, one PR)
In `src/modules/event-page/bento/__tests__/ticketLead.matrix.test.tsx`, describe block
`onTicketingLive and JSON-LD offer URL: ours when live, hers otherwise`:
replace the synchronous read with a wait, for example
`await waitFor(() => expect(seen[seen.length - 1]).toBe(r.inSite), { timeout: 3000 });`
then compute `live` from `seen[seen.length - 1]` and keep the `ticketOfferUrl` assertion unchanged.
Keep both existing waits (`findByTestId('buy-in-site')` / the pending wait). Do not weaken any assertion and do not
change any other test or any source file.

## Prove
- `npx vitest run src/modules/event-page/bento/__tests__/ticketLead.matrix.test.tsx` green 10 runs in a row
  (a shell loop is fine). Say honestly whether you could reproduce the red before the fix.
- PR body: one line on the cause, the run id above, and the loop result.

## Out of scope
Every other file. No new files.
