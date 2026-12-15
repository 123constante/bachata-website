# match-selling-ended: finished event Tickets screen

Branch: `claude/match-selling-ended` from main. Model: Sonnet. One PR.
Size: 5 files, 200 lines
Design: https://claude.ai/artifact/3jKATQi6bCGqN4AVaake9m (screen "sell-ended"; exact CSS, sizes and text are in the spec file below)

## Inventory first
Before code, write `docs/briefs/match-selling-ended/INVENTORY.md`: one row per difference below (file:line, condition that shows it, test), then a coverage count "N of 6".

## Spec
`git fetch origin brief/match-selling-ended && git show origin/brief/match-selling-ended:docs/design/match-selling/sell-ended-SPEC.md`
Build from the spec values, not from this description.

## Switch
New flag `organiserMatchSelling`, off. Add exactly this line after `organiserReviewMatch` in `src/lib/featureFlags.ts` (other PRs add the identical line):
`  organiserMatchSelling: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_SELLING === 'true',`
Flag off = behaviour and markup exactly as today.

## Change (flag on AND `lifecycle === 'ended'` only), in `src/modules/organiser/p3/tickets3/TicketList.tsx` + `ticketList.css`
1. Top row: link "&lsaquo; My events" (to the organiser events list) left, tag "Finished" right.
2. Centred: event name (bold, large), "Tickets" small under it.
3. Ticket cards styled per spec, "Ended" tag beside the name, not tappable.
4. Card line reads like "&pound;10 &middot; 40 of 40 sold &middot; sales closed Fri 4 Dec". Only from real data; drop a part you do not have.
5. Hint "This event is over, so its tickets cannot be changed." BELOW the cards.
6. Main button "See who bought" below the hint (opens the buyer list the file already opens).
Show 5 and 6 when the flag is on even if `organiserMatchEventPage` is off.
Refund rows, the cancelled wording and every non-ended state stay as today. No new screens, no new test pages.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No real Stripe.
One vitest file: flag on and off.

## Report
PR body from the template, with "Verified on real data" (and what was not verified), and anything left out with why.
