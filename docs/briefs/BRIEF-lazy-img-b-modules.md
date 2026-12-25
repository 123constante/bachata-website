# BRIEF: every image says how it loads (job B of 4: organiser and going)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/lazy-img-b-modules from main
Lane: normal, Sonnet. Attribute-only, no switch, no database change. Nothing may look different.
Design: none (attribute only; no screen changes)
Size: 7 files, 70 lines

Owner click 2026-12-25: lazy load every image below the fold. An audit of origin/main (f013b795d) found these tags with no `loading=` at all (`node scripts/audit-images.mjs` lists them). Never run `gh api`; read this brief with `git fetch origin brief/lazy-img-b-modules && git show FETCH_HEAD:docs/briefs/BRIEF-lazy-img-b-modules.md`.

## What main lacks
- changes: a test that fails when one of these files has an image tag with no loading attribute -- grep: imgLoadingModules

## Files
src/modules/organiser/p3/r4/R4Home.tsx
src/modules/organiser/p3/r4/R4TeamR2.tsx
src/modules/organiser/p3/new/FlyerStart.tsx
src/modules/organiser/p3/v2/FlyerSheet.tsx
src/modules/organiser/shared/VenueAddSheet.tsx
src/modules/going/GoingSheet.tsx
src/modules/__tests__/imgLoadingModules.test.ts (new)

## What to do
Line numbers are from f013b795d; find the tag, do not trust the number.
- Add `loading="lazy"` (rows of a list that runs below the first screen): R4Home.tsx:207 (waiting-list row face), R4TeamR2.tsx:261 (team row face), GoingSheet.tsx:33 (`FaceCircle`, also drawn inline by src/modules/event-page/bento/blocks/RsvpBlock.tsx:220, which can sit below the fold; inside the pop-up lazy loads at once, so nothing is lost).
- Add `loading="eager"` (top of its screen, a pop-up that opens on a tap, or a preview of a file the person just picked, where lazy would gain nothing): FlyerStart.tsx:131, FlyerSheet.tsx:197 and :261, VenueAddSheet.tsx:386.
- Before each edit, confirm the position yourself by reading the parent up to the route. If a tag marked eager is clearly below the first 844px of a 390 wide phone on first paint, use `lazy` and note it in the PR. If a tag marked lazy turns out to be the main picture at the top of its screen, use `eager` and note it.
- New test imgLoadingModules.test.ts: reads the source of the files above and fails if any `<img` tag in them has no `loading=`. Run it against the unfixed code first and paste the failing output in the PR.
- No other change: no class, size, src or wording edits. Do not touch src/modules/organiser/p3/new/sheetsD.tsx: open PR #3644 (claude/editor-flyer-keep) is editing it.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because only a loading attribute is added; what each screen shows signed out is unchanged.
- No signal: n/a because the attribute changes when a picture is requested, not what shows when it fails; the initial-letter fallbacks are untouched.
- Reload or Back: n/a because no state is added; the browser applies the attribute again on each load.
- Second save: n/a because nothing here saves; the flyer and photo previews keep their own save code untouched.
- Account type: n/a because the same tags render for every account type.
- Off or not loaded: n/a because no switch is added and the tags render as before while data loads.

## Done when
- `node scripts/audit-images.mjs` lists none of the files above.
- `npx tsc --noEmit`, the new test and the tests of the touched screens pass; `npm run lint` chain passes.
- PR body from the template with "## Verified" and "## Not verified". Stop after the push and report.
