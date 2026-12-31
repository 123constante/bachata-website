# Brief: draw(course-everyone): real-parts screens + spec
Brief-version: 2
Branch: claude/course-everyone-draw
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 15 files, 1500 lines
Design: https://claude.ai/artifact/5th6h8JJXWztSG7nBpWfbN (same page is prototype/course-everyone/drawing.html on this branch; owner said "build this" to it)

## Goal
Remake the approved sketch from the app's real parts with made-up data, inside the real site header and footer, and extract a build spec. No app code changes.

## What main lacks
- Real-parts screens for the Flyer-first course journey -- grep: course-everyone-screens

## Files
- prototype/course-everyone/app.html (new)
- prototype/course-everyone/cases.json (new)
- prototype/course-everyone/code-map.md (new)
- prototype/course-everyone/spec/ (new)
- prototype/course-everyone/drawing.html, FEATURE.md (already on this branch, read only)

## What to build
1. Read FEATURE.md (journeys, data sources, never-lost list, screen grid) and drawing.html first. Copy the pattern of prototype/organiser-app/ (app.html, cases.json, spec/, code-map.md) from main, including how it uses real app CSS and parts, and its spec extractor.
2. app.html: every screen of drawing.html, built from real app components/CSS, one link through the whole journey, made-up data only. Mark the file with the word course-everyone-screens. Screen files only show things; data sits in a separate file so the screen file can move into the app unchanged.
3. Also draw the three screens not in the sketch: See page, Edit, My events (organiser app: bar is Events / Money / More, main 3236f683). Plus one standard state each for code asked again, read refused / limit hit.
4. Fill every "mocked" cell of the FEATURE.md grid with a case. 390x844; nothing spills sideways at 320.
5. Words: flyer and link screens never say "price". No skip links on required questions. Booking link is read from the flyer QR code or shown as an orange "Add" line.
6. cases.json + spec/: exact CSS, sizes and text per case. code-map.md: per screen, what to reuse and what is missing (server reads, saves).
7. Any screen that cannot be made from real parts or cannot match the sketch: say so in the PR body.

## Do NOT touch
Anything outside prototype/course-everyone/. No src/**, supabase/**, workflows, scripts/**, .env*.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: draw the signed-out journey up to Publish and the email code step.
- No signal: draw the standard error state; typed answers stay.
- Reload or Back: n/a because a prototype saves nothing; code-map.md names what the app must keep.
- Second save: draw Publish tapped twice as one busy state.
- Account type: draw new visitor, dancer with no page, one page, two pages.
- Off or not loaded: draw the standard loading state.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
