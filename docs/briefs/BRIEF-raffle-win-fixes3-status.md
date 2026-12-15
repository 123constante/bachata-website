# BRIEF raffle-win-fixes3: prize status page matches the mockup

Size: 2 files, 30 lines
Design: approved mockup "raffle winner fixes", Prize page (values below are the spec)

PR #3231 is merged. Its switch `flags.raffleWinFixes2` is off. The status pages in
`src/modules/raffle-win/screens/StatusScreen.tsx` still differ from the mockup at 390x844.

## Change (only when `flags.raffleWinFixes2` is on; switch off stays byte-for-byte as today)

1. Font: the whole status page (`main`, all text and buttons) uses
   `"Bricolage Grotesque", system-ui, sans-serif`. Load it with `loadGigPosterFonts()` from
   `src/modules/dancer-app/shell/gigPosterFlag.ts`, in a `useEffect`.
2. "Message us on WhatsApp" (`win-message-whatsapp`): 17px, weight 800, colour `#0b2e17`,
   background `#25d366`, radius 18px. On live today it renders at regular weight: find which
   rule overrides `font-bold` on this link and make sure 800 is what renders.
3. "See what is on" and the other `quiet` links: 16px, weight 600, colour `#f7ecd9` (full), no underline.
4. Heading stays 34px weight 800; body 16px weight 400, `#f7ecd9` at 70%.

## Test
Extend `src/modules/dancer-app/screens/home/__tests__/raffleWinFixes2.test.tsx`: switch on gives the
font family and weights; switch off leaves classes unchanged. No raw Unicode punctuation in the file
(use `’` escapes). `npm run test:unit` for that file and `node scripts/check-dancer-area-isolation.mjs` pass.

## Limits
Max 2 files. No other screens. Walk the claimed page at 390x844 with the switch on.

## Inventory first
Before building, write INVENTORY.md (handover note, docs/handovers/): every field, state and option of the raffle status pages (none, error, other, cancel, ended, dead link) from StatusScreen.tsx and the live page, file:line cited, GAPs listed. The admin app has no version of these pages. End with a coverage count. It does not count toward the 2-file limit.
