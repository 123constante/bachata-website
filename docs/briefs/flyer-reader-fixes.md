# Flyer reader: make it work before its switch goes on (switch organiserFlyerReader stays OFF here)

Brief-version: 2

Design: no screen changes and no new mockup. The existing flyer reader screens stay as drawn (docs/design/flyer-read-screen.md). Only logic changes.
Owner said "Build this" 2026-12-25.

Size: 6 files, 250 lines

Real replies from the live function (10 flyers, read with today=2026-12-25 or 2026-12-17): `docs/briefs/flyer-reader-replies-2026-12-25.json` on this brief branch. Build test fixtures from them. The old fixtures used the app's own shape, which is why tests missed these faults.

## What main lacks
- changes: the flyer post sends a key the function rejects -- grep: image_base64
- changes: weekday words from the reader are rejected -- grep: weekday_printed

## Faults (all in src/modules/organiser/p3/new/)
1. The app posts `image`; the function reads `image_base64` (useFlyerRead.ts, `FlyerPost` and `deps.post`). Pin the request shape in a test.
2. `weekday_printed` arrives as a word ("Wednesday", "Thu", "Saturdays"); flyerReadShape.ts wants 0-6 and rejects the whole reply. Accept full, short and plural words and convert to 0-6 (Sunday = 0, as flyerToDraft expects). An unknown word becomes null, never a rejected reply. A number 0-6 still works.
3. A session with a start and no end is ticked (flyerToDraft.ts ~199-201), so even Save draft is refused (model.ts ~236, ~258). Do not invent an end time. Nothing the reader filled may block Save draft: keep the start where the screen can show it and leave the session unticked.
4. A printed date in the past is used and blocks saving, and later dates are dropped (flyerToDraft.ts ~127, ~152). Use only dates >= today. A repeating flyer whose printed dates are all past but has a weekday: the next such weekday, marked to check. A list of dates: keep every future one. All past and no weekday: leave the date empty.
5. `multi_event` for one weekly night (reply "bachateame": null dates, weekday "Saturdays") gives an empty date and a false "3 events" note (flyerToDraft.ts ~67, ~125, ~163). When no date in the reply is a real date and they all name the same single weekday, treat it as weekly and show no multi-event note. A real list of dated events keeps today's behaviour.

Out of scope: the server function and its prompt (other repo), multi-day festival session times, turning any switch on.

## Files
src/modules/organiser/p3/new/useFlyerRead.ts
src/modules/organiser/p3/new/flyerReadShape.ts
src/modules/organiser/p3/new/flyerToDraft.ts
src/modules/organiser/p3/new/__tests__/ (tests and fixtures)

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because the flyer button only shows inside the signed-in organiser area and this change does not touch sign-in.
- No signal: the read fails as today with the fill-by-hand path; the typed input and picked photo are not lost. Keep the existing test green.
- Reload or Back: n/a because carrying the flyer across reload is unchanged (website#3644); its tests stay green.
- Second save: Save draft after a reader-filled draft saves once and a second save succeeds too; no reader-filled value blocks either.
- Account type: n/a because who may read a flyer is decided by the server function, unchanged.
- Off or not loaded: with organiserFlyerReader off the create screen behaves exactly as today.

## Done
Tests built from the real replies prove: all 10 replies are accepted; none produces a draft that Save draft refuses; no draft starts on a past date. Run the repo's tests and typecheck before the one push. One branch, one PR.
```
PR BATCHING (docs/pr-batching-policy.md)
- ONE branch, ONE PR for this whole job. Push ONCE when finished.
- No follow-up PR for your own mistakes: fix them on this branch first.
- Migration? Include the fixture refresh and contract test in this same PR.
- DB test seeds: use tests/helpers/seed.ts, never raw INSERT into shared-key tables (cities). Find your migration by /^\d{14}_<slug>\.sql$/, never by a 9999 prefix or a copied placeholder version (npm run check:db-test-seeds).
- Docs / handover / memory / CI / test-only changes belong in this PR.
- CI on GitHub: Migration Proof / Header / Drift Check start by themselves on a migration PR; the rest runs only when the PR has the label run-ci. Run every CI step yourself and report it in the PR body.
- New migration file: name it with the REAL UTC timestamp from `node scripts/next-migration-version.mjs` when you write it. No 9999 placeholder (red), no renumber step; out-of-order versions are fine when replay proof passes.
- Migration PR: never push the branch twice for one slice (every push re-runs Migration Proof). Leave the Shape survey and Undo SQL / Forward-only sections blank unless you must write them: CI fills them. Never add run-ci yourself.
- Checkpoint progress in the PR description, not in extra pushes.
- If the PR would be under ~50 lines, stop and tell the orchestrator.
- PILOT (trial from 2026-10-08, judged after two batches; not binding until the owner adopts it):
  - Feature? You should fill in docs/templates/feature-sheet.md before
    building and put it in the PR. States come from
    docs/generated/event-shape-catalogue.md.
  - Bug fix? You should include the test/check that would have caught it, show
    it failing on the unfixed code, and name it in the PR body
    (agent-policy.md).
- Open the PR with `gh pr create` using GH_BOT_TOKEN; NEVER the GitHub MCP create tool (it authors as the owner, who then cannot approve, and apply-migrations refuses).
