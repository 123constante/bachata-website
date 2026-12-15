# BRIEF raffle-win-fixes4: prize status page link and spacing match the mockup

Size: 2 files, 15 lines
Design: approved mockup "raffle winner fixes", Prize page (values below are the spec)

PR #3238 is merged. Its switch `flags.raffleWinFixes2` is off. Three values on the status pages in
`src/modules/raffle-win/screens/StatusScreen.tsx` still differ from the mockup at 390x844.

## Change (only when `flags.raffleWinFixes2` is on; switch off stays as today)

1. The quiet links ("See what is on", ended page "Message us"): **underlined** (mockup CSS
   `text-decoration:underline`), weight 600, 16px, `#f7ecd9`. PR #3238 removed the underline: that was
   wrong in its brief.
2. Heading `h1`: `letter-spacing: normal`, `line-height: 1.05`. Live renders it squeezed tighter.
3. Paragraph under the heading: `line-height: 1.4` (22px on 16px text). Live renders about 26px.

## Test
Update the matching assertions in `src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx`.
No raw Unicode punctuation in the file. Run that test file and `node scripts/check-dancer-area-isolation.mjs`.

## Limits
Max 2 files. No other screens.

## Inventory first
Before building, write INVENTORY.md (handover note, docs/handovers/): every field, state and option of the
raffle status pages (none, error, other, cancel, ended, dead link), file:line cited, GAPs listed. Start from
`docs/handover/raffle-win-fixes3-INVENTORY.md`; the admin app has no version of these pages. End with a
coverage count. It does not count toward the 2-file limit.
