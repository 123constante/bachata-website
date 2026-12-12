# new-night C fix 2 (PR website#3064, branch claude/new-night-c)

Bug (review r2, HIGH): the blank "Party" row the create page starts with survives "Add it",
because `untouched` in `src/modules/organiser/p3/new/SheetSession.tsx` only matches a blank
`class` row. Go live then keeps asking for a start and end, and the page cannot remove the row.
Hits One date (default), Monthly and Class-then-party.

Fix: a row with no start, no end, no people, no levels and no typed title (empty, or equal to
its own type label) is untouched whatever its type. Remove the `type === 'class'` condition only.
A row with ANY typed content must still be kept.

Test (in `p3/new/__tests__/newNightSheetsC.test.tsx`): start from the page's real starting rows
(find the function that builds them; do not hand-write them), add one session, assert no blank
row of any type is left. Run it against the old code first; it must fail.

Also add one line to `docs/briefs/HANDOVER-new-night-c-fix1.md`. No other change. Max 3 files.
