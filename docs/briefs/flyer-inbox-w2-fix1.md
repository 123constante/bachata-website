# Brief: Flyer inbox W2 fix 1: a share that partly waits already loses nothing
Brief-version: 2
Branch: feat/flyer-inbox-w2
Lane: careful, Opus. Repo 123constante/bachata-website. Existing PR #3946, head f0eef705b: push to the same branch.
Size: 5 files, 150 lines
Design: no screen change

## Goal
Nothing the admin shares is ever dropped. Review 3946-r1 blocked on this.

## What main lacks
- No check that a card already there holds what was shared -- grep: already_here

## Files
- src/modules/organiser/flyer-inbox/useShareUpload.ts
- src/modules/organiser/flyer-inbox/__tests__/shareUpload.test.ts
- public/share-sw.js (comment only, see 3)
- docs/handover/flyer-inbox-w2-pr-body.md

## What to build
1. Live `flyer_inbox_add_v1` answers `already_here: true` when ANY one picture matches a waiting card, and stores nothing. `sendShare` then removes the share from the phone. So A+B while A waits loses B, and A shared again with "cancelled tonight" loses the words. Fix in `sendShare`: after `already_here`, compare the returned card's `image_sha256` and `words` with what was sent. Missing pictures or new words go in a further `flyer_inbox_add_v1` call (only the missing pictures, the words only if the card does not hold them, a client_key derived from the share key so a retry gives the same card). Repeat while it still matches another card. Words only with no picture left is a valid card. Remove the share only when every picture and the words are on a card. New cards get the read started as today. Check the card JSON really returns `image_sha256` and `words` (admin repo supabase/migrations/20270328100933_flyer_inbox_cards_v1.sql, `_flyer_inbox_card_json_v1`); if it does not, stop and report.
2. Review N2: opening the inbox while the card is being added must not start two paid reads.
3. Review N1: a revert leaves the worker installed on admin phones, still storing shares. Do not build anything now: say in the PR body (and in one comment line in share-sw.js) that undo means replacing share-sw.js with a worker that unregisters itself, not deleting it.

## Do NOT touch
supabase/**, src/modules/organiser/p3/**, src/components/ui/**, workflows, scripts/**, .env*, any file not listed under Files.

## What can go wrong (test each one)
A+B while A waits; same picture with new words; same picture with the same words (no second card); all pictures on two different cards; failure or lost signal between the two calls, then retry (no duplicate, nothing lost); inbox opened mid add (one read).

## Six situations (the reviewer ticks each)
- Signed out: unchanged, share held.
- No signal: between the two calls, share stays.
- Reload or Back: no second card.
- Second save: same derived key returns the same card.
- Account type: unchanged, admin only.
- Off or not loaded: unchanged, card is still made.

## Done when
One push; tests green; PR body handover file updated; last commit subject ends with the [worker-done ...] marker.
