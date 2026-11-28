# INVENTORY: venue add W4b-2 (P182 country, P183 tests)

Admin venue editor (`bachata-admin-11april`) is NOT in this repo or session scope: no file:line cited there (GAP-1).

| # | Field / state | Where (Website) | Status |
|---|---|---|---|
| 1 | `formatVenueAddress` country arg, strips trailing country | `src/lib/formatVenueAddress.ts:37-48` | covered (new cases in `src/lib/__tests__/formatVenueAddress.test.ts`) |
| 2 | VenueEntity address line, flag on | `src/pages/VenueEntity.tsx:492-494` | fixed: passes `country` |
| 3 | VenueEntity address line, flag off | `src/pages/VenueEntity.tsx:494` | covered (new `VenueEntity.address.test.tsx`) |
| 4 | VenueBlock address line, flag on | `src/modules/event-page/bento/blocks/VenueBlock.tsx:46` | GAP-2: snapshot has no country |
| 5 | Snapshot venue shape | `src/modules/event-page/types.ts:184-209`, `useEventPageQuery.ts:312` | no `country` key |
| 6 | Feedback draft restore / clear | `VenueFeedbackSheet.tsx:7-21,50-52` | covered (new test) |
| 7 | Signed-out prompt + focus | `VenueFeedbackSheet.tsx:38-40,89-97` | covered (new test) |
| 8 | "Something wrong?" absent on VenueEntity | `src/pages/VenueEntity.tsx` (never rendered) | covered (flag off test) |

GAPs: 1 admin editor not inspectable here; 2 VenueBlock country needs the snapshot RPC (admin repo) to add `country`; 3 draft is written to sessionStorage only on sign-in click and after send, not on every keystroke (close/reopen works via component state; a remount loses unsent text).

Coverage: 6 of 8 rows covered or fixed; 2 gaps open (rows 4, 5).
