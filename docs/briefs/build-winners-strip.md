# Brief: winners strip on the event page, visible to everyone (Website repo, flag OFF)

Owner approved "build this" 2026-12-05 (winners wall plan, strip = 6 latest + "See all winners"). One branch, one PR.

Size: 4 files, 250 lines

If 4 files is not enough, STOP and write a handover; do not widen.

Flag OFF = event page byte-for-byte as today. Design: owner-approved mockup of record (strip = 5a): https://claude.ai/artifact/LjVr9tsfKG9VirJpUhw6jS . Reuse the existing event-page chip look; do not invent new styling.

## Step 0: INVENTORY.md first (before any code)
Write the inventory in the PR body (or `docs/briefs/winners-strip-INVENTORY.md` if it fits the file limit): every field, state and option the current event-page raffle tile shows (RaffleBlock.tsx sections, old `raffle-winners-wall` block, `raffle-winner-strip` chips, join states), the data each reads, file:line cited, with any GAP listed. End with a coverage count ("N of N items accounted for"). The new strip must not change any listed item.

## Goal
On the event page raffle tile (`src/modules/event-page/bento/blocks/RaffleBlock.tsx`, the `showWall` block ~L461-530) show a "Recent winners" strip of the 6 latest winners to EVERYONE (joined or not), with a link "See all winners" to `/raffles`.
Today the strip shows only when `flags.raffleWinnersWall && joined`, from the board's last-7-days list. Leave that old path and its flag untouched. The new strip is a separate flag.

## Flag
Add `raffleWinnersStrip` in `src/lib/featureFlags.ts`: `import.meta.env.VITE_ENABLE_RAFFLE_WINNERS_STRIP === 'true'`. Default OFF. Read next to the neighbours.

## Data (already live on prod)
The wall page merged in #2871 has `src/lib/raffleWinnersWall.ts` with the parser and query hook for `raffle_winners_wall_v1` (returns `{winners:[{winId,firstName,avatarUrl,profileSlug,nightTitle,nightDate,wonAt}], next}`). REUSE it: fetch page 1 with limit 6 (add a small exported helper or `p_limit` param there; do not copy the parser). Take the first 6, newest first. No paging in the strip.

## Behaviour
- Strip shown only when flag on AND at least 1 winner. 0 winners or error = strip hidden, no error text (page must not look broken).
- Loading: show nothing (no layout jump: keep it below the machine row, above existing chips).
- Each chip: avatar (reuse `PersonAvatar`, size 32; no photo = its letter fallback) + first name. A chip is a `<Link to={`/dancers/${profileSlug}`}>` only when `profileSlug` is set, else a plain span (same pattern as the existing `raffle-winner-chip` block). Min tap height 44px via explicit px (html font-size is ~13.5px on phones).
- Title line "Recent winners" (reuse `.rsb-wall-title`), then chips (reuse `.rsb-winner-chips` / `.rsb-winner-chip`), then a `<Link to="/raffles">See all winners</Link>` with min-height 44px, muted gold link style already used in this block.
- When the new strip shows, do NOT also show the old `raffle-winners-wall` block (no two strips). Old block stays as is when the new flag is off.
- Use `&rsquo;`, `&hellip;` entities in JSX, never raw Unicode punctuation.
- Do not change the cabinet, lever, join dialog, or any copy outside the strip.

## Files
1. `src/lib/featureFlags.ts`
2. `src/lib/raffleWinnersWall.ts` (only a tiny helper/limit param if needed)
3. `src/modules/event-page/bento/blocks/RaffleBlock.tsx`
4. `src/modules/event-page/bento/blocks/__tests__/RaffleBlock.winnersStrip.test.tsx`

## Tests (must pass)
Flag off: no new strip, old behaviour. Flag on, 0 winners: hidden. Flag on, error: hidden, no text. Flag on, 3 winners: 3 chips + See all winners link to /raffles. 8 winners returned: 6 shown. Joined and not joined both show it. Winner with slug = link to /dancers/slug; without = not a link. No old block alongside the new strip.

## Verified / Not verified (PR body)
Run `npm run pre-ship` and the unit tests for the touched files; say honestly what you did not run. State that no 390x844 walk was done by you (the lead does it). PR title: `feat(raffles): winners strip on the event page for everyone (flag off)`.
