# BRIEF: pictures at the top of a screen load straight away

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/lazy-img-top from main
Lane: normal, Sonnet. Attribute-only, no switch, no database change. Nothing may look different.
Design: none (attribute only; no screen changes)
Size: 7 files, 60 lines

Owner click 2026-12-25: "Top pictures first". Some pictures at the top of screens are marked lazy, so they start loading late. Never run `gh api`; read this brief with `git fetch origin brief/lazy-img-top && git show FETCH_HEAD:docs/briefs/BRIEF-lazy-img-top.md`.

## What main lacks
- changes: a test that fails when one of these top-of-screen pictures is still lazy -- grep: imgLoadingTop

## Files
src/components/venue/VenueHeroMosaic.tsx
src/modules/organiser/p3/screens/DetailsScreen.tsx
src/pages/VendorDetail.tsx
src/pages/OrganiserProfile.tsx
src/pages/Tonight.tsx
src/components/account/profiles/SideAvatar.tsx
src/modules/__tests__/imgLoadingTop.test.ts (new)

## What to do
Line numbers are from 535ebb37b; find the tag, do not trust the number. Set `loading="eager"` on:
- VenueHeroMosaic.tsx:56, the mosaic cell img.
- DetailsScreen.tsx:135, the cover `<BrokenImage>` (it takes a `loading` prop, default lazy).
- VendorDetail.tsx:355, the hero img.
- OrganiserProfile.tsx:230, the organiser avatar img.
- Tonight.tsx:395, the card img: eager for the first two cards only (`index < 2`), lazy for the rest.
- SideAvatar.tsx: pass `loading="eager"` to PersonAvatar. Do not change PersonAvatar's default.
- Before each edit, confirm the position by reading the parent up to the route. If a picture is not in the first screen at 390x844, leave it lazy and say so in the PR.
- New test imgLoadingTop.test.ts: reads the source and fails if a named tag is not eager. Run it against the unfixed code first and paste the failing output in the PR. Keep imgLoadingSmall.test.ts green.
- No other change: no class, size, src or wording edits.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because only a loading attribute changes; what each screen shows signed out is unchanged.
- No signal: n/a because the attribute changes when a picture is requested, not what shows when it fails.
- Reload or Back: n/a because no state is added.
- Second save: n/a because nothing here saves.
- Account type: n/a because the same tags render for every account type.
- Off or not loaded: n/a because no switch is added and the tags render as before while data loads.

## Done when
- `npx tsc --noEmit`, the new test and the tests of the touched screens pass; `npm run lint` chain passes (`check:images` included).
- PR body from the template with "## Verified on real data" and "## Phone QA" filled in. If you cannot edit the PR, put the full text in your last commit message. Stop after the push and report.
