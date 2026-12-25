# BRIEF: festival page photos load only when scrolled to

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/lazy-img-c-festival from main
Lane: normal, Sonnet. Look must stay identical, no switch, no database change.
Design: none (the page must look exactly as today; no new screen)
Size: 4 files, 180 lines

Owner click 2026-12-25: lazy load every image below the fold. On /festival/:slug these photos are CSS backgrounds, so the browser fetches them all at first paint although they sit below the hero. Never run `gh api`; read this brief with `git fetch origin brief/lazy-img-c-festival && git show FETCH_HEAD:docs/briefs/BRIEF-lazy-img-c-festival.md`.

## What main lacks
- changes: festival photos below the hero are real lazy images, with a test -- grep: festivalLazyPhotos

## Files
src/pages/FestivalDetail.tsx
src/components/festival/FestivalHeadliners.tsx
src/components/festival/FestivalPhoto.tsx (new)
src/pages/__tests__/festivalLazyPhotos.test.tsx (new)

## What to do
Line numbers are from f013b795d; find the element, do not trust the number. FestivalDetail.tsx is large: grep, then read a slice.
- One small component FestivalPhoto.tsx: `<img alt="" loading="lazy" decoding="async">` that fills its box (absolute, inset 0, 100% wide and high, object-fit cover, border-radius inherit), with `position` as a prop for object-position. Use `usePhotoFallback` from src/modules/person-page/frame/usePhotoFallback.ts so a broken photo renders nothing, including one that failed before hydration (this route is server rendered; a bare onError is not enough).
- Src: `optimizedImageUrl(url, width)` from src/lib/imageCdn.ts, same width as the `cssUrl` call it replaces.
- Five background photos. Keep each div and its class, drop its `backgroundImage` style, put FestivalPhoto inside. Each box keeps its own crop:

| Box | Where | Width | object-position |
|---|---|---|---|
| `.fh-av-clip` | FestivalHeadliners.tsx:51 | 160 | center |
| `.nl-img` | FestivalDetail.tsx:3139 | 160 | center top (CSS at :1021) |
| `.v-img` | FestivalDetail.tsx:3529 | 480 | center |
| `.v-photo-extra` | FestivalDetail.tsx:3545 | 320 | center |
| `.o-avatar` | FestivalDetail.tsx:3633 | 160 | center |

- `.v-photo-extra` (CSS at FestivalDetail.tsx:1010) is NOT positioned: add `position:relative; overflow:hidden` to it, or the picture covers the whole venue photo box.
- Keep what the CSS does today: `.v-card:hover .v-img` and `.nl-frame:hover .nl-img` scale, `.o-avatar::after` star badge and border, the `.no-photo` variants, the headliner sheet (`.fh-sheet`), the extra photo's border-top and filter. The picture must not cover the badge or the initial letter.
- First check each one really is below the first 844px of a 390 wide phone on first paint. Leave any that is above it as it is and say so in the PR.
- Do NOT touch the video poster, VideoFrame.tsx or VideoEmbed.tsx.
- Test festivalLazyPhotos.test.tsx: each of the five renders an `<img loading="lazy">` with the right src and object-position when a photo exists, the `.no-photo` version with no `<img>` when it does not, and no `<img>` after a load error. Run against the unfixed code first and paste the failing output in the PR.

## What can go wrong: one test or measure each
1. A photo is stretched or re-cropped: screenshot all five boxes before and after at 390x844, including a venue with an extra photo.
2. Round avatars turn square (no overflow hidden on `.o-avatar`): border-radius inherited by the img.
3. The extra venue photo escapes its strip: the screenshot in line 1.
4. Something spills sideways at 320 wide: check.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the festival page is public; photos render the same signed in or out, covered by the new test with no session.
- No signal: a photo that fails to load renders nothing and the box keeps its plain background, as today; one test.
- Reload or Back: n/a because no state is added; the browser lazy-loads again on each visit.
- Second save: n/a because this page saves nothing.
- Account type: n/a because the page is the same for every account type.
- Off or not loaded: no switch; while festival data loads the sections are not rendered, as today, and a person or venue with no photo keeps the no-photo box; one test.

## Done when
- The new test, `npx tsc --noEmit` and the `npm run lint` chain pass.
- PR body from the template: "## Phone QA" with before and after screenshots of the five boxes at 390x844 and a 320 wide check, "## Verified" and "## Not verified". Stop after the push and report.
