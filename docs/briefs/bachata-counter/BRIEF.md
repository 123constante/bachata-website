# BRIEF: Bachata counter page at /bachata-counter

Branch: claude/bachata-counter from origin/main
Brief-version: 2
Size: 22 files, 4300 lines (most of it is moving tested code as it is)
Design: https://claude.ai/artifact/LkGB9jqeXiHa3BNNcAtj78 (the screen files in drawing.json are the design; they are the spec)

A free public page, no sign-in, nothing saved to the server: two songs with a live 1-to-8 count, how-to-count text and a song list.

## Carried files (same folder as this brief, on branch brief/bachata-counter)
Each JSON file is {"path": "file text"}. Unpack with a ten-line node script.
- drawing.json: the drawn screen (prototype/bachata-counter/), made on the real app with made-up data.
- testapp.json: a standalone vanilla TypeScript test app with the working engine and its tests (src/, index.html). `index.html` + `src/main.ts` are the behaviour to port.

## What main lacks
- A bachata counter page -- grep: bachata-counter
- The counter screen -- grep: BachataCounterScreen
- The media host for songs -- grep: media.bachatacalendar.co.uk/counter

## Prototype checklist
Each line is in the drawing (CounterScreen.tsx, BachataCounterScreen.tsx, main.tsx CASES).
- [ ] two song buttons at the top, picked one outlined
- [ ] big circle: play sign before first play, then the count; tap starts or pauses
- [ ] part name line, part progress bars, short last 8-count
- [ ] time, previous, play/pause, next, loop buttons
- [ ] part buttons row, tap jumps, swipe stays put
- [ ] message line: sound tip, loading, loop on/off, last part, end of song, load error
- [ ] h1, lead, sound tip, how-to-count text
- [ ] song list rows, tap picks and scrolls to the counter, "On now"
- [ ] "Find a bachata class in London" button
- [ ] link lines on the learn page and the classes page
End with a tap table in the PR body (button | destination | prototype/OLD). Any OLD row = not done.

## Inventory first
Before building, write docs/briefs/bachata-counter/INVENTORY.md: every control, state, message and saved value in testapp `src/main.ts` + `index.html` and in the drawing, file:line cited, with GAPs listed, ending in a coverage count. Tick it off at the end.

## Deliverables
1. Add the prototype folder as carried. Move `CounterScreen.tsx`, `BachataCounterScreen.tsx`, `content.ts`, `counter.css` into `src/modules/bachata-counter/` as they are (small additions only, no rewrite of look or words). The prototype then imports from the module; it never reaches the live site.
2. Move the engine (`fileSong`, `song`, `songSource`, `sounds`, `songMap`, `timing`, `esamujer.beats`) into `src/modules/bachata-counter/engine/` with its three test files, passing under the repo's vitest. Song URLs become `https://media.bachatacalendar.co.uk/counter/<song>-v1.mp3` (dardos-v1.mp3, esamujer-v1.mp3).
3. Replace `main.ts` with a React hook/container that feeds `CounterView` and `CounterActions`. Full start and full stop: on unmount close the audio context, cancel the frame loop, abort any download, release the wake lock. Nothing touches window/document/localStorage during server render.
4. Route: server-rendered like `app/routes/for-organisers.tsx` (NOT prerendered), added to `app/routes.ts`, `app/lib/eventRootForward.ts` and `app/routes/sitemap.tsx`. Title "Bachata Counter: learn to count bachata | Bachata Calendar", indexable, preview image, own breadcrumb route id (the drawing borrows learnBachataLondon).
5. `app/csp.ts` connect-src: add https://media.bachatacalendar.co.uk.
6. One link line each on `src/pages/seo/LearnBachataLondon.tsx` and the classes page, placed and worded as `addLink()` in the drawing's main.tsx. Also add the page to `public/llms.txt` and the list in `check-gsc.mjs`.

## Behaviour (fixes to the test app; each with a test)
- No audio is downloaded before the first press (the test app downloads on open and on every pick).
- Picking the other song stops sound, aborts the old download, shows the new song from the top, loop off, and never auto-plays. The pick is remembered; blocked localStorage or an unknown saved id falls back to the first song.
- The big circle starts the song before the first play.
- While loading, the circle never says "Press play"; no "Loading the song" left behind after a mid-load switch.
- "No sound?" line shows in the counter's message line on the first play of a visit.
- "didn't load" and "paused while hidden" messages wrap to two lines, not cut, at 390x664.
- Screen wake lock only while playing; released on pause, end, hide and leave; silently skipped where unsupported.
- App hidden mid-song pauses; one press of play carries on.
- Dardos: "End" must not show before the music stops, and the shown length must not jump between two values.
- The song position line is measured in counts, not seconds (the songs drift).
- Keyboard behaviour as in the test app. No analytics beyond the normal page view.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same page for everyone; no sign-in anywhere on it.
- No signal: the song error line shows in the counter; pressing play again retries and keeps the picked song.
- Reload or Back: starts from the top, song choice kept; leaving by any route stops sound and timers; returning works without reload.
- Second save: n/a because nothing is saved to the server; a double tap on play must not start two sounds or two downloads.
- Account type: n/a because every account sees the same page.
- Off or not loaded: before the script runs, the server HTML shows h1, how-to text and song titles; pressing play does nothing harmful.

## Done when
- Each line above holds; nothing spills sideways at 320 wide; at 390x844 and 390x664 the play button is on screen without scrolling.
- The drawing and the built page look the same at 390x844 with the site header and footer (screenshots in the PR).
- No audio file in the repo. For a browser walk use a generated silent or click track served locally, never downloaded music.
- The PR body says the two mp3 files must be uploaded to the media bucket before release.

## Files
- src/modules/bachata-counter/ (new)
- prototype/bachata-counter/ (new)
- docs/briefs/bachata-counter/INVENTORY.md (new)
- app/routes/bachata-counter.tsx (new)
- app/routes.ts
- app/lib/eventRootForward.ts
- app/routes/sitemap.tsx
- app/csp.ts
- src/lib/breadcrumbs/buildBreadcrumbs.ts
- src/pages/seo/LearnBachataLondon.tsx
- src/components/seo/classes/ClassesTwoDoors.tsx
- public/llms.txt
- scripts/check-gsc.mjs
