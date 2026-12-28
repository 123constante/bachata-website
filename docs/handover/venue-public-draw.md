# Venue page: every saved venue fact (live build): handover

Brief: `docs/briefs/venue-public-live.md` (branch `brief/venue-public-live`, version 2). Ticket `dt_c6364b835866`. Branch `claude/venue-public-draw`. PR #3829. Code head f1f025b; later commits change this file only.

## What changed
- The venue page (`/venue-entity/:id`) now always shows: every station nearest first, the "Getting here" note, wheelchair words with the access note, opening hours, every video.
- No made-up photo labels: no photos = a short "No photos yet" strip; one or two photos = only that many tiles.
- The `everyFact` switch is gone. The event page is the same as main (empty diff for `src/modules/event-page/`). Custom typed tags stay hidden.
- "Today" in the hours table is marked only after the page has loaded in the browser, so a cached page cannot show yesterday's mark.
- `wheelchair` is not sent by the database yet. Until the admin migration lands, no wheelchair words show; the saved access note still does.

## Prototype checklist
- [x] every station, nearest first
- [x] Getting here note
- [x] wheelchair words and access note (words appear once the database sends the field)
- [x] opening hours always
- [x] every video plays on tap (YouTube and Vimeo on tap; direct files play muted by themselves, as before). Real players not tried.
- [x] no made-up photo labels

## Six situations
- Signed out: public page; same view.
- No signal: the page's existing error state; nothing new.
- Reload or back: read-only page; nothing to lose.
- Second save: nothing saves.
- Account type: same view for everyone.
- Off or not loaded: a missing fact is hidden.

## Checks (run on f1f025b or the commit before it, as said)
- tsc (`tsconfig.app.json`) on f1f025b: 0 errors in branch files. Prototype folder typechecked before the last two small commits: 0 errors.
- Build: pass. Mojibake, dancer-area isolation: pass. Knip on f1f025b: pass.
- Unit tests (before the last two small commits): 45788 pass, 17 fail in 5 files (`integrityCouldNotRun` and four `*.contract` files), the same count and files the drawing job saw on main. The venue tests were re-run on the final code: 109 pass, 1 skipped.
- New page tests (`VenueEntity.savedFacts`): 8 of 12 fail on main's code; the other 4 check that nothing shows.
- `npm run lint`: 8 of 40 links red, the same number as on main in this sandbox; none is about a file in this branch as far as the log shows.
- `check:images` (strict): red on `VenueAddSheet.tsx`, which this branch does not change.
- Walk: 6 made-up venues at 390x844 and 320x640: no sideways spill, cut text or page errors.
- One review round (subagent): 2 bugs found, both fixed.

## Not verified
- `check:bundle-budget`: it cannot read `vite.config.ts` in this sandbox. CI has to confirm the size.
- CI results: this job may not call the GitHub API.
- Vercel preview URL: `api.vercel.com` is blocked in this sandbox. The Vercel comment on PR #3829 has it.
- Desktop layout (1280px and wider) after moving the hours row.
- A real phone, real venue rows, real YouTube or Vimeo players.

## PR #3829 description: the lead pastes this

````markdown
Dancers now see every saved venue fact on the venue page: every station (nearest first), the "Getting here" note, wheelchair words with the access note, opening hours always, every video, and no made-up photo labels. The event page is unchanged and custom tags stay hidden. Brief: `docs/briefs/venue-public-live.md`. Handover: `docs/handover/venue-public-draw.md`.

Wheelchair words appear once the separate admin migration sends the field; until then nothing shows for it.

## Verified on real data
- Shapes surveyed: 69 public venues on production, counts only, read 2026-12-28 by the drawing job: 54 with 1 station, 12 with 2, 1 with 3 or more; 4 with transport notes; 28 with wheelchair known; 5 with one video and none with more; 20 with opening hours; 1 with no photo and 5 with one
- Checks run: walk.mjs 6 venue cases at 390x844 and 320x640 (no sideways spill, cut text or page errors); tsc 0 errors in branch files; build, knip, mojibake and dancer-area isolation pass; unit tests 45788 pass, 17 fail in 5 files this branch does not touch
- NOT verified: the page with real venue rows; wheelchair words from the database (not sent yet); the first-load size check, which cannot run in this sandbox; desktop layout
## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: 6 made-up venues (everything, nothing, 3 stations, 3 videos, no photos, one photo) in Chromium
- Not verified: a real phone; YouTube and Vimeo players (made-up data uses small local clips)
````

## Tap table
| Button | Destination | prototype/OLD |
|---|---|---|
| Photo tiles | full-screen photo viewer | live |
| What's on row | that event's page | live |
| Address | Google Maps | live |
| Copy | copies the address | live |
| Get directions (card and bottom bar) | directions sheet (Google, Apple, Citymapper, Uber) | live |
| Video | plays in the page | live |
| Call, contact links | phone, mail, website, social | live |
| FAQ question | opens the answer | live |
| Try again | reloads the failed part | live |
