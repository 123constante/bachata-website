# BRIEF: every image says how it loads (job D of 4: dancer app, profile setup, person page, claim)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/lazy-img-d-dancer from main
Lane: normal, Sonnet. Attribute-only, no switch, no database change. Nothing may look different.
Design: none (attribute only; no screen changes)
Size: 9 files, 90 lines

Owner click 2026-12-25: lazy load every image below the fold. An audit of origin/main (f013b795d) found these tags with no `loading=` at all (`node scripts/audit-images.mjs` lists them). Never run `gh api`; read this brief with `git fetch origin brief/lazy-img-d-dancer && git show FETCH_HEAD:docs/briefs/BRIEF-lazy-img-d-dancer.md`.

## What main lacks
- changes: a test that fails when one of these files has an image tag with no loading attribute -- grep: imgLoadingDancer

## Files
src/modules/dancer-app/screens/home/RaffleDoorView.tsx
src/modules/dancer-app/screens/home/homeRaffleWin.tsx
src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
src/modules/person-page/template/PersonTemplate.tsx
src/modules/raffle-win/profile/PhotoCutoutPreview.tsx
src/modules/teacher-claim/ClaimAnyonePage.tsx
src/modules/setup-profile/SetupProfileScreens.tsx
src/modules/setup-profile/YoureIn.tsx
src/modules/__tests__/imgLoadingDancer.test.ts (new)

## What to do
Line numbers are from f013b795d; find the tag, do not trust the number.
- Add `loading="eager"` (top of its screen, a pop-up that opens on a tap, or a preview of a file the person just picked, where lazy would gain nothing): RaffleDoorView.tsx:36, homeRaffleWin.tsx:121, :122, :124, PosterSteps.tsx:361, PersonTemplate.tsx:67, PhotoCutoutPreview.tsx:21, ClaimAnyonePage.tsx:156, SetupProfileScreens.tsx:246, YoureIn.tsx:40.
- Before each edit, confirm the position yourself by reading the parent up to the route. If a tag marked eager is clearly below the first 844px of a 390 wide phone on first paint, use `lazy` and note it in the PR. If a tag marked lazy turns out to be the main picture at the top of its screen, use `eager` and note it.
- New test imgLoadingDancer.test.ts: reads the source of the files above and fails if any `<img` tag in them has no `loading=`. Run it against the unfixed code first and paste the failing output in the PR.
- No other change: no class, size, src or wording edits.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because only a loading attribute is added; what each screen shows signed out is unchanged.
- No signal: n/a because the attribute changes when a picture is requested, not what shows when it fails; the initial-letter fallbacks are untouched.
- Reload or Back: n/a because no state is added; the browser applies the attribute again on each load.
- Second save: n/a because nothing here saves; the photo previews keep their own save code untouched.
- Account type: n/a because the same tags render for every account type.
- Off or not loaded: n/a because no switch is added and the tags render as before while data loads.

## Done when
- `node scripts/audit-images.mjs` lists none of the files above.
- `npx tsc --noEmit`, the new test and the tests of the touched screens pass; `npm run lint` chain passes.
- PR body from the template with "## Verified" and "## Not verified". Stop after the push and report.
