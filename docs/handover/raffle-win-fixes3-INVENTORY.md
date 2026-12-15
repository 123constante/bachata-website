# INVENTORY raffle-win-fixes3: raffle status pages

Source: `src/modules/raffle-win/screens/StatusScreen.tsx` (line numbers at branch base). The admin app has no version of these pages. The live page was not opened (no network walk from this worker): GAP-1.

## Pages (kind) and copy
| Kind | Icon | Heading | Body | Source |
|---|---|---|---|---|
| none | moon | No nights open right now | Check back soon. Your prize is kept. | COPY, l.35 |
| error | warning | Something went wrong | Check your connection and try again. | l.36 |
| other | lock | Already claimed | claimed by a different account, message organiser | l.37 |
| cancel | no-sign | This link is no longer valid | organiser cancelled; message them | l.38 |
| ended | moon | This win has ended | free place ran out, still in the draw | l.40 |
| dead link | ? | This link can't be used | broken, used or cancelled; QR is in dashboard | DEAD_COPY, l.28-32; shown for `cancel` when `raffleWinFixes` on |

## Fields / controls
- Days-left pill, `none` only, expiry switch on: `DaysLeftPill` l.11-21, "Last day" at 0.
- After-lock hint, `error` + `afterLock`: l.78.
- Buttons: Check again (none), Retry (error), See open nights + Message (ended), Go to my dashboard (dead), Message us on WhatsApp (other/cancel, `raffleWinFixes`), mailto organiser (other/cancel, `raffleWinPolish`, not `raffleWinFixes`), See what is on (other/cancel, not dead).
- Switch `raffleWinFixes2`: "Message us" wording, short min-height, and (this PR) font, WhatsApp weight, quiet links.

## GAPs
- GAP-1: live page not walked; the cause of regular weight on live was not reproduced in a browser. No global rule overriding `font-bold` was found in `src/index.css`; the fix sets weight inline so no rule can override it.
- GAP-2: no state for network-offline vs server error (both `error`).

Coverage: 6 of 6 states (none, error, other, cancel, ended, dead link) and 7 of 7 controls listed; 2 GAPs.
