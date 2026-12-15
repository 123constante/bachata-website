# INVENTORY raffle-win-fixes4: raffle status pages

Source: `src/modules/raffle-win/screens/StatusScreen.tsx`. Starts from `docs/handover/raffle-win-fixes3-INVENTORY.md` (states, copy and controls unchanged). The admin app has no version of these pages.

## Pages (kind): none (moon), error (warning), other (lock), cancel (no-sign), ended (moon), dead link (`?`, shown for `cancel` when `raffleWinFixes` on).

## Changed by this PR (only when `flags.raffleWinFixes2` is on)
| Element | Where | Before | After |
|---|---|---|---|
| Quiet links ("See what is on", ended "Message us") | `quietStyle` | no underline | `text-decoration: underline`, 600, 16px, #f7ecd9 |
| h1 | heading inline style | tight tracking, 1.02 | `letter-spacing: normal`, `line-height: 1.05` |
| Paragraph under h1 | inline style | inherited (~26px) | `line-height: 1.4` |

Switch off: classes and look unchanged.

## GAPs
- GAP-1: live page not walked from this worker; values follow the mockup spec.
- GAP-2: no state for network-offline vs server error (both `error`).

Coverage: 6 of 6 states and 7 of 7 controls listed; 3 of 3 brief changes applied; 2 GAPs.
