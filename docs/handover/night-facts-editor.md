# Handover: night facts 3b, editor venue sheets

Branch `claude/night-facts-editor`, PR #3832. Fix 1 (review findings) is in.
PR text, ready to use: `docs/handover/night-facts-editor-pr-body.md` (both PR-body checks pass on it).
tsc run on a1e8b7f: 0 errors in branch files (`npx tsc --noEmit -p .`).

## Done
- Holder count sheet before a venue save, old-flyer sheet after it, hidden-flyer card on the date. `useVenueChange` in `src/modules/organiser/p3/v2/VenueChange.tsx`; the two RPCs in `p3/data/venueChange.ts`.
- Wired: night page (change, back to usual, undo changes), Every tab, date sheet (change, use usual, reset), Edit night, Details.
- One night's flyer stays on the night. Raffle winners in the move words. Types, write-doors list, data-contracts rule.
- Screenshots: `docs/walk/night-facts-editor/`.

## Open
1. `organiser_venue_change_check_v1` is live on prod (definition read 2026-12-28), so the merge order no longer matters.
2. PR #3832 is open. Its body on GitHub must be replaced with the text above: the worker could not edit it (`gh api` banned). e2e smoke was not run here.
3. The Home going card (brief item 7) has its own branch.
4. No `/code-review` round was run, and there is no review stamp.
5. Own-venue dates are now counted by the server's rule (`readOwnVenueDates`). Not yet tried against a real reply.
6. Wording for the owner: guests only reads "0 people have a place. We will email them."; the every-week sheet does not mention guests.

## Traps
- The server can leave a hidden flyer out of the date read, so the flyer question never depends on a flyer showing on screen.
- Fixture walks: `window.__fxVenueCheck = () => ({ data: {...}, error: null })` sets the check's answer on the event test page.
