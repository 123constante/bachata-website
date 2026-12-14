# ev-organisers match round 2: two-column timeline cards (PR website#3191, branch claude/ev-organisers-fixtures)

Size: 3 files, 20 lines
Design: `docs/briefs/ev-organisers-fixtures-frames.md` on branch `brief/ev-organisers-fixtures` (cases ev-o-other-off and ev-o-two-pages).

Never run `gh api`. Start from the head of `claude/ev-organisers-fixtures` (920c380ea or later). Push to that branch, not a new one.
No new screens. Change only the three items below.

## INVENTORY.md step (do this first)
BEFORE building, write `INVENTORY.md` (scratch, not committed): every field, state and option the two-room timeline cards show today (admin app, current Website, public page), file:line cited, with GAPs listed, plus each item below with the file:line it changes. End with a coverage count "N of 3".

## Changes
1. `src/modules/organiser/p3/v2/nightBody.css`: add `flex: 1` to `.nb-root .nnt-open`. In the picture the title button fills the card, so the people chips sit at the bottom of a card stretched by its taller neighbour.
2. Same file: add `overflow-wrap: anywhere` to `.nb-root .nnt-block`, so a name chip in a narrow two-room card wraps inside the card (the picture wraps "Marco Invited" and "Sofia Not claimed") instead of running past its edge. If `.nb-person` / `.nb-pill` / `.nb-tag` rules stop the wrap, fix only that rule; chips in a full-width card must look as before.
3. `src/modules/organiser/p3/r4/__fixtures__/eventOrgFixture.ts`: in the two-room cases Sofia must show "Not claimed". The base fixture seeds `unclaimedKey(occId, [ana, marco, sofia, james])`; the two-room night has no James, so that key is missed. Seed the unclaimed read for the two-room teacher ids, every Friday occurrence.

## Tests
One test that the two-room case renders "Not claimed" for Sofia; run it against the old fixture first, it must fail.

Done when `npm run typecheck` has 0 errors in your files and `npx vitest run src/modules/organiser` and `npm run lint` pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
