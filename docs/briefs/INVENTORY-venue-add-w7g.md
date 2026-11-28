# INVENTORY W7g: add-venue sheet nits (P210)

Line numbers are CURRENT main `VenueAddSheet.tsx` (f27f7ef) before the W7g edit.

## States of the "Venue saved. The photo didn't upload." alert (:153-159)
| State | Line | Test |
|---|---|---|
| Shown after create ok + attach failed | :140 | `upload 403 ...` |
| First-attempt reason shown (N1) - was never shown | :137-140 | N1 |
| Try again ok -> finish | :124-130 | `upload 403 ...`, S2 |
| Try again fails -> retryProblem | :129 | S1 x2 |
| Skip photo -> finish | :158 | `skip photo ...` |

## Ways the sheet can close (Sheet.tsx: Close button, scrim, Escape; all call `onClose`)
| State | Before | After | Test |
|---|---|---|---|
| Card / search, nothing saved | onClose | onClose (unchanged) | existing |
| Saved, photo failed | onClose, venue not handed back | finish(savedVenue), once | N2 (Close + Escape) |
| Nearby alert | onClose | unchanged | none (GAP, untouched) |

## Nits
| Id | Change | Test |
|---|---|---|
| N1 | `setRetryProblem(why)` in `save()`; generic STILL_FAILED not shown first time (headline already says it) | N1 |
| N2 | `closeSheet` wrapper + once-only `done` ref in `finish` | N2 |

Coverage: 2 nits, 2 tests, 1 GAP (nearby close, out of scope). Backdrop path shares the `onClose` prop with Close (one handler), tested via Close and Escape.
