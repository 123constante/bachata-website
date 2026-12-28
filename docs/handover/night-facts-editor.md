# Handover: night facts 3b, editor venue sheets

Branch `claude/night-facts-editor`. **No PR yet**: `gh pr create` is refused in the cloud sandbox and the ticket bans `gh api`.
PR text, ready to use: `docs/handover/night-facts-editor-pr-body.md` (both PR-body checks pass on it).
tsc run on a1e8b7f: 0 errors in branch files (`npx tsc --noEmit -p .`).

## Done
- Holder count sheet before a venue save, old-flyer sheet after it, hidden-flyer card on the date. `useVenueChange` in `src/modules/organiser/p3/v2/VenueChange.tsx`; the two RPCs in `p3/data/venueChange.ts`.
- Wired: night page (change, back to usual, undo changes), Every tab, date sheet (change, use usual, reset), Edit night, Details.
- One night's flyer stays on the night. Raffle winners in the move words. Types, write-doors list, data-contracts rule.
- Screenshots: `docs/walk/night-facts-editor/`.

## Open
1. **Merge order:** `organiser_venue_change_check_v1` was not on prod on 2026-12-28. Merged before it, no organiser can change a venue.
2. Open the PR from the text above. Then watch CI: e2e smoke was not run here.
3. **Home going card (brief item 7)** needs its own PR, because the dancer-area guard refuses dancer-app files beside organiser files: from `main`, `git apply docs/handover/night-facts-home-card.patch`. It was built and tested here (homeOptionB tests).
4. No `/code-review` round was run, and there is no review stamp.
5. When the RPC is live: read its real reply and check that it counts own-venue dates as the client does (coming, not cancelled, `venue_id` in `override_keys`). If the two differ, "Move those dates too" refuses to save.
6. Wording for the owner: guests only reads "0 people have a place. We will email them."; the every-week sheet does not mention guests.

## Traps
- The server can leave a hidden flyer out of the date read, so the flyer question never depends on a flyer showing on screen.
- Fixture walks: `window.__fxVenueCheck = () => ({ data: {...}, error: null })` sets the check's answer on the event test page.
