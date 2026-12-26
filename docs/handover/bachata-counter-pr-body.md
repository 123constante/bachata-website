## Summary
- New free public page `/bachata-counter`: two songs with a live 1-to-8 count, how-to-count text and a song list. No sign-in, nothing saved to the server.
- The screen, words and CSS are the drawing's files, moved as they are. The engine is the test app's, moved with its tests. `counterPlayer.ts` replaces the test app's `main.ts`.

**Before release (owner):**
1. Upload `dardos-v1.mp3` and `esamujer-v1.mp3` to the media bucket under `counter/`. Until then, play shows "The song didn't load".
2. The bucket must allow the site to read them (a CORS rule for `https://www.bachatacalendar.co.uk`). The browser downloads the song with `fetch`, which is blocked without it. Not checked: the media host is not reachable from the build session.

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Song buttons (2) | shows that song from the top, silent | prototype |
| Big circle | play / pause | prototype |
| Play / pause | play / pause | prototype |
| Previous, Next | start of that part | prototype |
| Loop | repeats the part | prototype |
| Part buttons, song line | jumps to that part | prototype |
| Song list rows | picks the song, scrolls to the counter | prototype |
| Find a bachata class in London | `/classes` | prototype |
| Try the bachata counter (learn page, classes page) | `/bachata-counter` | prototype |

## Choices to look at
- Classes page link: it sits at the top of the "two doors" block (the file the brief names), under the intro and the join card. The drawing shows it straight under the page title.
- Lengths (4:13 and 4:40) are the drawing's, written by hand so the time never jumps. If a recording's real length differs, change `lengthSec` in `engine/song.ts`.
- Dardos runs on about 13 s after its last count. The circle shows a dash and "Outro" there; "End" waits for the music to stop.
- The breadcrumb id had to go in `siteIa.ts`, where all ids live, not `buildBreadcrumbs.ts`.
- The drawing's inner `<main>` is a `<div>`: the site already wraps every page in `<main>`.
- Tests changed: three assertions in `songMap.test.ts` now expect the new song addresses the brief asks for.

Screenshots at `docs/briefs/bachata-counter/walk.jpg`: drawing 390x844, built 390x844, playing, 390x664, load error at 320x568.

## Verified on real data
- Shapes surveyed: none needed; the page reads nothing from the database. Its data is two fixed songs, and both are tested.
- Checks run: 24 player tests, 5 page tests, 112 engine tests; full unit suite (17 failures, all in 5 files that fail the same way on main here: 4 need a live database key, 1 is a sandbox TypeScript setup test); tsc 0 errors; knip, integrity, mojibake and dancer-area isolation pass; production build passes. `check:images` and `lint:architecture` are red on main too, with the same counts and nothing from this branch.
- NOT verified: the real mp3 files and their CORS rule; the CI jobs and the Vercel preview (neither reachable from the build session).

## Phone QA
- Sizes checked: 390x844, 390x664, 360x640, 320x568
- Walked: first open, load error, slow load, play, pause by circle, part tap, loop, picking song 2 from the list, reload, leaving to classes and Back, play again, the page with scripts off, and the links from the learn and classes pages (also at 320 wide). Local server with made-up data and a generated click track.
- Not verified: a real phone, real sound, iPhone Safari, and the screen staying on (tested in code only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBdodXyNsqGDmz35Yw
