# P491 W7: review r1 fixes on PR #3472

Size: 5 files, 80 lines
Brief-version: 2
Branch: `claude/p491-setup-web` (same branch and PR; do not merge).
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w7.md`.
Review: `git fetch origin claude/review-3472-r1 && git show FETCH_HEAD:docs/review/3472-r1.md`.

## What main lacks
- changes: photo circle wired on the setup photo screen -- grep: p491-w7

## Files
src/modules/setup-profile/PosterQuestions.tsx
src/modules/setup-profile/PosterQuestions.test.tsx
src/modules/setup-profile/SetupProfileScreens.tsx
src/modules/setup-profile/setupMarker.ts
src/modules/setup-profile/YoureIn.tsx

## Change
1. F1, blocking. `src/modules/setup-profile/PosterQuestions.tsx` photo screen: delete the dead
   `<div className="face">Tap to add</div>` and pass `circle` to `<AvatarUpload>`. The circle must look as in
   `docs/design/setup-profile/SPEC.md` (`.face`); if the `circle` variant differs inside `.spf`, fix that only
   for this screen, without changing other `AvatarUpload` users.
2. `PosterQuestions.test.tsx`: assert the upload gets `circle: true`, not the dead div. Add one test with the
   REAL `AvatarUpload` that the "Add your photo" file input exists.
3. F2. `SetupProfileScreens.tsx`: write the marker only for `restore` or `create`. `setupMarker.ts`: the
   in-memory read is checked with `isMarker` too.
4. F6. `YoureIn.tsx`: with no photo and no name the ring shows the wave emoji, as `SetupProfileScreens.tsx` does.

## Proof
Run the setup-profile tests, FinishProfile tests, `node scripts/check-dancer-area-isolation.mjs`, `npx tsc`.
Walk the photo screen at 390x844 with a mocked backend if you can; say if not.
PR body must keep "## Verified on real data" and "## Phone QA" filled in truthfully: check it and fix it.

Handover: `docs/handover/p491-w7.md`, 15 lines max, with "Not verified".
