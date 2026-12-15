# Handover match-selling fix E
Done: (1) Inter Variable pinned on price sheet (tk-sheet) and raffle sheet (p3-sheet-match), flag-on classes only; (2) raffle header min-height 40 on the matched sheet only; (3) ended `.tix3-se-sub` is block with line-height 16.2px (about 4px shorter header). `.tix3-se-hint`, Sold sheet, people.css, r4EventsMatch.css, shared Sheet.tsx untouched.
CSS-only, so no unit test needed. Flag-off output is unchanged: every selector needs a class only rendered with the flag on (`.tix3-se-sub` is rendered only by the flag-on ended screen, TicketList.tsx:115).
Next: owner to compare the price date line, raffle chips (Followers 65.5), raffle top at 300, and ended header on a phone preview.
