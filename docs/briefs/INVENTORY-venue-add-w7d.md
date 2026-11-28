# INVENTORY W7d: add-venue photo fixes (P200)

Line numbers are the CURRENT main `VenueAddSheet.tsx` (a98b76f) before the W7d edit.

## States of the photo row (card, `place` set)
| State | Where | Test |
|---|---|---|
| No photo: "Add a photo" label | :192-197 | N2 test, `without a photo` |
| Photo picked: preview + "Change photo" + Remove | :191-199 | `Remove tap drops the preview` |
| Preview URL unavailable: "Photo added" span | :192 | not reachable in jsdom (GAP, accepted) |
| Busy: input + Remove disabled, label only classed `is-disabled` (N1) | :193,:197 | `busy disables ...` (now also the pick button) |
| Bad file: `photoProblem` text | :102,:104,:200 | N9 bad-file test |
| Create fails (nearby): photo kept in state | :132 | N9 create-fails test |

## States of the "Venue saved. The photo didn't upload." alert (:177-182)
| State | Line | Test |
|---|---|---|
| Shown after create ok + upload/RPC failed | :126-127 | `upload 403 ...` |
| Try again ok -> `finish` | :112-118 | `upload 403 ...`, S2 |
| Try again fails -> nothing shown (S1) | :112-118 | S1 x2 |
| Retry after upload ok / RPC failed re-uploads (S2) | :109-111 | S2 |
| Skip photo -> `finish` | :180 | `skip photo picks the saved venue` |
| Draft not cleared (N3) | :126-127 | N3 |

## Review items
| Id | Line changed | Test |
|---|---|---|
| S1 | :112-118, alert | S1 403 copy; S1 generic line |
| S2 | :109-111 | S2 (upload once, update twice) |
| N1 | :193 | busy test (pick button disabled; `p3-btn:disabled` style) |
| N2 | :193-195 | N2 click-forwarding test |
| N3 | :126-127 | N3 |
| N4 | :152 | code comment only, no test |
| N5 | venuePhotoApi.ts:13-15 | path-regex test (existing) |
| N6 | :38 | existing unit suite; lint error count 9 -> 8 |
| N7 | test :49 | invocationCallOrder assert |
| N8 | test :81, :101 | renamed; S2 and busy asserts added |
| N9 | test | bad file; create fails |

GAPs: "Photo added" fallback span (no `createObjectURL` in the browser) is not tested. N6 deviation: the object URL is made in the pick handler, not inside an effect, because `react-hooks/set-state-in-effect` errors on an effect that sets state; the effect only revokes.

Coverage: 12/12 items (S1, S2, N1-N9) covered; 1 GAP listed above.
