# Inventory: claim done step -> Set up payouts

Admin app: not touched (this repo only; the claim RPC already returns `organiser_id`).

| State | Where it lives |
|---|---|
| Flag `claimDoneGetPaid` (new, default OFF) | src/lib/featureFlags.ts, next to `organiserTicketing` (line 127) |
| Needs `organiserTicketing` | src/lib/featureFlags.ts:127 |
| Done step markup | src/modules/organiser/claim-link/ClaimLinkPage.tsx `step === 'done'` |
| organiserId from redeem result | `ClaimOutcome.success.organiserId: string \| null` (claimLinkModel.ts:12), kept in `outcome` state |
| Page name | `pageName` state (ClaimLinkPage.tsx), from `fetchOrganiserHome` |
| Set up payouts target | `getPaidStartPath` (src/modules/organiser/p3/tickets/paths.ts:18) |
| Open my page | `ORGANISER_HOME_PATH`, testid `claim-open-page` (kept) |
| Flag off / ticketing off / id null | today's markup, unchanged |

Public page: no change.

GAP: none. `outcome` is not cleared before `done`, so no new state was needed.
Browser walk at 390x844 not done in this run (flag default OFF).

Coverage: states listed 6 / states built 6.
