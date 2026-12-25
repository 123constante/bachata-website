# Brief: fix(organiser): editor v2 shows failed saves and retry works (P693, P694, P695)
Brief-version: 2
Branch: claude/editor-save-failures
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 7 files, 200 lines
Design: none (no new screen; reuse the sheets' existing error line or the editor's existing toast/error style)

## Goal
When a save in the organiser editor v2 fails, the organiser sees it, nothing typed or uploaded is lost, the old flyer, gallery and video stay, and trying again works.

## What main lacks
- extends: after a version conflict, a retry must use the current series version; `runHeld` keeps `seriesVersion` even when no series step landed, so every retry is refused -- grep: seriesVersion
- extends: every save through `useSaveNow` that fails shows a message; several callers ignore `ok: false` -- grep: saveNow
- extends: flyer, gallery and video saves in EveryBody must throw on failure, like `mustSave` in NightBody, so the sheet stays open with its error and does not clear the link -- grep: mustSave

## Files
src/modules/organiser/p3/v2/editorModel.ts
src/modules/organiser/p3/v2/saveNow.ts
src/modules/organiser/p3/v2/EditorV2.tsx
src/modules/organiser/p3/v2/EveryBody.tsx
src/modules/organiser/p3/v2/NightBody.tsx
src/modules/organiser/p3/v2/OneOffBody.tsx
tests for the above (existing pattern)

## Facts (read on origin/main fde745434)
- `saveNow` returns `{ ok: false, error }` and does not throw. It shows no toast on failure.
- `editorModel.ts` `runHeld` returns `seriesVersion: r.seriesVersion` in the hold, and the next run prefers `h.seriesVersion` over the fresh one.
- `EveryBody.tsx` `saveFlyer` and `saveBoth` (about line 369) ignore the result; `VideoSheet.tsx` and `FlyerSheet.tsx` already show an error when `onGallery` / the flyer callback throws.
- `send`, `saveName`, `saveMusic`, `saveAbout` in EveryBody and similar callers in NightBody and OneOffBody: check each one's sheet.

## What to build
1. Keep the held series version only when a series step landed. Keep the idempotency keys and landed list as today: a network failure must still not write twice.
2. List every `saveNow` / `onSave` caller in editor v2 in the PR body with what the organiser sees on failure. Fix each silent one once, in the narrowest shared place.
3. Flyer, gallery, video saves: throw on failure.

## What can go wrong (test each)
- Version conflict, then retry after refetch: succeeds.
- Network drop where the write did land, then retry: not applied twice.
- Multi-step save with series step landed and a later step failed: retry uses the landed version.
- Failed flyer upload save: old flyer stays, sheet open, message shown.
- Failed video link save: typed link stays in the box.
- Failed name/music/venue save: sheet stays open, typed input kept.
- A failed Undo still shows its own message.

## Do NOT touch
Server, supabase/**, the flag-off old editor, src/components/ui/**, workflows, scripts/**, .env*.

## Six situations
- Signed out: a save refused for no session shows the same error and keeps input
- No signal: message shown, input kept, retry works
- Reload or Back: n/a because no new state is stored
- Second save: retry and double tap do not write twice
- Account type: n/a because permissions unchanged
- Off or not loaded: n/a because no switch added

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. If you cannot edit the PR body, leave it in docs/handover/p693-editor-save-failures.md below a `---`.
