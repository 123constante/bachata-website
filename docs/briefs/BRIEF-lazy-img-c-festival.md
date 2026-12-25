# BRIEF: festival page photos load only when scrolled to (job C of 4)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/lazy-img-c-festival from main
Lane: normal, Sonnet. Look must stay identical, no switch, no database change.
Design: none (the page must look exactly as today; no new screen)
Size: 5 files, 200 lines

Owner click 2026-12-25: lazy load every image below the fold. On /festival/:slug these photos are CSS backgrounds, so the browser fetches them all at first paint although they sit below the hero. Never run `gh api`; read this brief with `git fetch origin brief/lazy-img-c-festival && git show FETCH_HEAD:docs/briefs/BRIEF-lazy-img-c-festival.md`.

## What main lacks
- changes: festival photos below the hero are real lazy images, with a test -- grep: festivalLazyPhotos

## Files
src/pages/FestivalDetail.tsx
src/components/festival/FestivalHeadliners.tsx
src/components/VideoFrame.tsx
src/components/VideoEmbed.tsx
src/pages/__tests__/festivalLazyPhotos.test.tsx (new)

## What to do
Line numbers are from f013b795d; find the element, do not trust the number. FestivalDetail.tsx is large: grep, then read a slice.
- Five background photos: FestivalHeadliners.tsx:51 (`.fh-av-clip`), FestivalDetail.tsx:3139 (`.nl-img`), :3529 (`.v-img`), :3545 (`.v-photo-extra`), :3633 (`.o-avatar`). Keep each div and its class. Drop the `backgroundImage` style and put inside it `<img src={same optimised url} alt="" loading="lazy" decoding="async">` that fills the box (absolute, inset 0, 100% wide and high, object-fit cover, object-position center, border-radius inherit). `cssUrl(x, w)` wraps a url for CSS; use the plain url helper it is built on at the same width.
- Keep what the CSS does today: `.v-card:hover .v-img` scale, `.o-avatar::after` star badge and border, the `.no-photo` variants, the headliner sheet (`.fh-sheet`). The picture must not cover the badge or the initial letter.
- First check each one really is below the first 844px of a 390 wide phone on first paint. Leave any that is above it as it is and say so in the PR.
- Video poster, FestivalDetail.tsx:3172 through VideoFrame.tsx:45 into VideoEmbed.tsx: only if it can be done with no visible change once the video is on screen, hold the poster back until the video is near the viewport (VideoEmbed already has an IntersectionObserver). Other pages use VideoEmbed (event page, venue page): their behaviour must not change, so make it opt-in from the festival page. If it cannot be done cleanly, leave it and say so under "Not verified".
- Test festivalLazyPhotos.test.tsx: each of the five renders an `<img loading="lazy">` with the right src when a photo exists, and the `.no-photo` version with no `<img>` when it does not. Run against the unfixed code first.

## What can go wrong: one test or measure each
1. A photo is stretched or off-centre: measure each box at 390x844 before and after; sizes equal.
2. Round avatars turn square (no overflow hidden on `.o-avatar`): border-radius inherited by the img.
3. A broken photo url shows the browser's broken-picture icon where today nothing shows: hide the img on error so the box background shows, as today.
4. Something spills sideways at 320 wide: check.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the festival page is public; photos render the same signed in or out, covered by the new test with no session.
- No signal: a photo that fails to load hides itself and the box keeps its plain background, as today; one test.
- Reload or Back: n/a because no state is added; the browser lazy-loads again on each visit.
- Second save: n/a because this page saves nothing.
- Account type: n/a because the page is the same for every account type.
- Off or not loaded: no switch; while festival data loads the sections are not rendered, as today, and a person or venue with no photo keeps the no-photo box; one test.

## Done when
- The new test, `npx tsc --noEmit` and the `npm run lint` chain pass.
- PR body from the template: "## Phone QA" with before and after screenshots of the lineup, venues and organiser sections at 390x844 and a 320 wide check, "## Verified" and "## Not verified". Stop after the push and report.
