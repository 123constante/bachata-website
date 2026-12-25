# BRIEF: every image says how it loads (job A of 4: shared parts and pages)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/lazy-img-a-shared from main
Lane: normal, Sonnet. Attribute-only, no switch, no database change. Nothing may look different.
Design: none (attribute only; no screen changes)
Size: 10 files, 100 lines

Owner click 2026-12-25: lazy load every image below the fold. An audit of origin/main (f013b795d) found these tags with no `loading=` at all (`node scripts/audit-images.mjs` lists them). Never run `gh api`; read this brief with `git fetch origin brief/lazy-img-a-shared && git show FETCH_HEAD:docs/briefs/BRIEF-lazy-img-a-shared.md`.

## What main lacks
- changes: a test that fails when one of these files has an image tag with no loading attribute -- grep: imgLoadingShared

## Files
src/components/account/profiles/SwitchPill.tsx
src/components/events/SeriesDatesSheet.tsx
src/components/profile/FacePhotoParts.tsx
src/components/profile/OldPhotoSheet.tsx
src/components/profile/ZoomConfirm.tsx
src/components/venue/VenueVideoEmbed.tsx
src/pages/OrganiserHeroM.tsx
src/pages/RaffleDoor.tsx
src/components/__tests__/imgLoadingShared.test.ts (new)

## What to do
Line numbers are from f013b795d; find the tag, do not trust the number.
- Add `loading="eager"` (top of its screen, or inside a pop-up that opens on a tap, so lazy would gain nothing): SwitchPill.tsx:41, SeriesDatesSheet.tsx:47, FacePhotoParts.tsx:156 and :167, OldPhotoSheet.tsx:171, ZoomConfirm.tsx:54 and :59, OrganiserHeroM.tsx:125, :129, :130, RaffleDoor.tsx:110.
- Add `loading="lazy"`: the `<iframe>` in VenueVideoEmbed.tsx:33 (it sits near the end of the venue page, src/pages/VenueEntity.tsx:726).
- Before each edit, confirm the position yourself by reading the parent up to the route. If a tag marked eager is clearly below the first 844px of a 390 wide phone on first paint, use `lazy` and note it in the PR.
- New test imgLoadingShared.test.ts: reads the source of the files above and fails if any `<img` or `<iframe` tag in them has no `loading=`. Run it against the unfixed code first and paste the failing output in the PR.
- No other change: no class, size, src or wording edits. Do not touch the calendar files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because only a loading attribute is added; what each screen shows signed out is unchanged.
- No signal: n/a because the attribute changes when a picture is requested, not what shows when it fails; existing broken-picture handling is untouched.
- Reload or Back: n/a because no state is added; the browser applies the attribute again on each load.
- Second save: n/a because nothing here saves.
- Account type: n/a because the same tags render for every account type.
- Off or not loaded: n/a because no switch is added and the tags render as before while data loads.

## Done when
- `node scripts/audit-images.mjs` lists none of the files above.
- `npx tsc --noEmit`, the new test and the tests of the touched screens pass; `npm run lint` chain passes.
- PR body from the template with "## Verified" and "## Not verified". Stop after the push and report.
