# Brief: night facts 3b fix 1: review findings on website#3832
Brief-version: 2
Branch: claude/night-facts-editor
Fix-of: #3832
Lane: careful, Opus. Repo 123constante/bachata-website. Same PR, no new PR.
Size: 8 files, about 90 lines plus tests
Base: branch head 45dd130e9 (worker push plus one hook-lint fix; keep the `function addFlyer` declaration in DateSheet.tsx).

## What main lacks
- changes: the server's start-time rule in the own-venue date count -- grep: startedInLondon

## Files
src/modules/organiser/p3/data/venueChange.ts
src/modules/organiser/p3/v2/VenueChange.tsx
src/modules/organiser/p3/v2/VenueSheets.tsx
src/modules/organiser/p3/v2/NightBody.tsx
src/modules/organiser/p3/v2/EveryBody.tsx
src/modules/organiser/p3/screens/DateSheet.tsx
src/modules/organiser/p3/screens/DetailsScreen.tsx
src/modules/organiser/p3/r4/R4EditNight.tsx
docs/handover/night-facts-home-card.patch

## Fix (paths under src/modules/organiser/p3/)
1. BLOCKING, data/venueChange.ts `readOwnVenueDates` (name the new helper `startedInLondon`): it must count exactly as the server does, or "Move those dates too" refuses to save for ever. Server (admin migration 20270328100537): dates that are not cancelled, `start_at > now()` (when there is no start time: date >= today London), own venue, and the date's venue IS DISTINCT FROM the new venue. So: pass the new venue id in; drop dates that already started (`materialised_start_utc` is the LOCAL wall clock stored as UTC, ADR-002, so compare it with the London wall clock now, never with `Date.now()`); after reading the details, drop dates whose own venue equals the new one; then compare the count with `shown`.
2. v2/NightBody.tsx and v2/EveryBody.tsx: the `onFailed` of the flyer sheet closes it without `setNewFlyer(false)`, so the next normal opening shows no flyer and a new photo replaces instead of adding. Reset it.
3. v2/VenueSheets.tsx: "Undo before then and nothing is sent" is false on screens with no Undo after a venue save (date sheet, Details, Edit night). Show only "The email goes 10 minutes after you save." there; the night page and Every tab keep both sentences. Do not add an Undo.
4. v2/VenueChange.tsx `sendMoved`: no busy state, so Save on Details and Edit night stays tappable during the batch. Block the second tap.

## Tests
A test for each of 1 to 4 that fails on 45dd130e9 (run it there first). For 1 cover: an own-venue date already at the new venue, and one that started earlier today. Also one test each for the plain-save ask on screens/DetailsScreen.tsx and r4/R4EditNight.tsx that fails if the ask is removed.

## Do NOT
No other findings, no refactor, no dancer-app files, do not apply docs/handover/night-facts-home-card.patch (it now has its own branch): delete that patch file.

## Six situations
- Signed out: the check fails, failed state, nothing saved.
- No signal: failed state, nothing saved, picked venue kept, Try again.
- Reload or Back: sheet closes, nothing saved.
- Second save: fix 4, one tap sends one batch.
- Account type: same step for organiser owner, manager and admin.
- Off or not loaded: no switch; function missing on the server = failed state.

## Done when
One push; tests green; tsc and `node scripts/check-hook-lint.mjs origin/main` pass; PR body updated if a statement in it became false; last commit subject ends with the [worker-done ...] marker. Do not run `gh api`; read this brief with git fetch + git show.
