# BRIEF: four below-fold tags load only when scrolled to

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/lazy-img-small from main
Lane: normal, Sonnet. Attribute-only, no switch, no database change. Nothing may look different.
Design: none (attribute only; no screen changes)
Size: 5 files, 40 lines

Owner click 2026-12-25: lazy load every image below the fold. Never run `gh api`; read this brief with `git fetch origin brief/lazy-img-small && git show FETCH_HEAD:docs/briefs/BRIEF-lazy-img-small.md`.

## What main lacks
- changes: a test that fails when one of these four tags has no loading="lazy" -- grep: imgLoadingSmall

## Files
src/components/venue/VenueVideoEmbed.tsx
src/modules/organiser/p3/r4/R4Home.tsx
src/modules/organiser/p3/r4/R4TeamR2.tsx
src/modules/going/GoingSheet.tsx
src/modules/__tests__/imgLoadingSmall.test.ts (new)

## What to do
Line numbers are from f013b795d; find the tag, do not trust the number.
- Add `loading="lazy"` to: the `<iframe>` at VenueVideoEmbed.tsx:33 (near the end of the venue page, src/pages/VenueEntity.tsx:726), the waiting-list row face at R4Home.tsx:207, the team row face at R4TeamR2.tsx:261, and the `FaceCircle` img at GoingSheet.tsx:33 (also drawn inline by src/modules/event-page/bento/blocks/RsvpBlock.tsx:220; inside the pop-up lazy loads at once).
- Before each edit, confirm the position yourself by reading the parent up to the route. If a tag is the main picture at the top of its screen, leave it and say so in the PR.
- New test imgLoadingSmall.test.ts: reads the source of the four files and fails if the named tag has no `loading="lazy"`. Run it against the unfixed code first and paste the failing output in the PR.
- No other change: no class, size, src or wording edits. Do not add `loading="eager"` anywhere.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because only a loading attribute is added; what each screen shows signed out is unchanged.
- No signal: n/a because the attribute changes when a picture is requested, not what shows when it fails.
- Reload or Back: n/a because no state is added; the browser applies the attribute again on each load.
- Second save: n/a because nothing here saves.
- Account type: n/a because the same tags render for every account type.
- Off or not loaded: n/a because no switch is added and the tags render as before while data loads.

## Done when
- `npx tsc --noEmit`, the new test and the tests of the touched screens pass; `npm run lint` chain passes.
- PR body from the template with "## Verified" and "## Not verified". Stop after the push and report.
