# match-selling-raffle: raffle pop-up with winner choice and winners count

Branch: `claude/match-selling-raffle` from main. Model: Sonnet. One PR.
Size: 5 files, 300 lines
Design: https://claude.ai/artifact/RCiJEsLajfcnwbQVVro6xJ (tap the raffle square; exact CSS, sizes and text are in the spec files below)

## Inventory first
Before code, write `docs/briefs/match-selling-raffle/INVENTORY.md`: every control and state (open, closed, drawn, past, off, switched off by us, view only, loading, error) with the read field / RPC (file:line), GAPs, then a coverage count.

## Spec
`git fetch origin brief/match-selling-raffle`, then `git show origin/brief/match-selling-raffle:docs/design/match-selling/<file>`:
`raffle-SPEC.md`, `raffle-off-SPEC.md` (read only from `div.scrim` / `div.sheet` down) and `raffle-mockup-js-SPEC.md`.

## Switch
New flag `organiserMatchSelling`, off. Add exactly this line after `organiserReviewMatch` in `src/lib/featureFlags.ts` (other PRs add the identical line):
`  organiserMatchSelling: import.meta.env.VITE_ENABLE_ORGANISER_MATCH_SELLING === 'true',`
Flag off = exactly as today.

## Change (paths under `src/modules/organiser/p3/events/raffle/`: `RaffleSheet.tsx`, `raffleApi.ts`, `raffleModel.ts`)
Flag on, the pop-up matches the spec:
- Title "Raffle, (date)", big "N entered", steps Open / Entries / Closed / Winner.
- "Leader or follower can win": Anyone / Leaders / Followers. RPC `organiser_raffle_night_role_set_v1(p_occurrence_id, p_role)`. Current value = `winner_role` on the night in `organiser_raffle_nights_v1`. That field is being added by a separate database change: if the key is ABSENT from the row, do not show these buttons at all (never show "Anyone" as a guess). `null` = Anyone.
- "First time or everyone (same every week)": New people only / Everyone (existing `setRaffleAudience`; drop "(same every week)" for one-offs).
- "How many winners": minus / number / plus, 1 to 10. RPC `organiser_raffle_night_winners_set_v1(p_occurrence_id, p_count)`; current value `winners_count`.
- "Close the raffle" (keep today's confirm step).
- Owner only for winner choice and winners count (`permission_denied` for managers). Team view per spec: controls greyed, "View only: ask the owner."
- Switched off by us: greyed "Raffle: Off" switch + "Switched off by Bachata Calendar. Message us to change this."
- Keep what the app has that the drawing lacks (drawn facts, winner, open again, cancel-by-message). Nothing removed.
Refusals (`raffle_locked`, `night_past`, `invalid_role`, `permission_denied`, network) show one plain line and the control goes back to the saved value. Tapping the current choice sends nothing. After a save, refetch.
No draw logic changes.

## Rules
Follow the repo CLAUDE.md (safe-edit for files over 2 KB, HTML entities in JSX, px sizes). Never `gh api`. No new screens, no new test pages.
One vitest file: flag on/off, field absent, owner vs view only, refusal.

## Report
PR body from the template, with "Verified on real data", and anything left out with why.
