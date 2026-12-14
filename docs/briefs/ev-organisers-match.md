# ev-organisers match: close the gaps between the Organisers box and its pictures (PR website#3191, branch claude/ev-organisers-fixtures)

Size: 5 files, 120 lines
Design: `docs/briefs/ev-organisers-fixtures-frames.md` on branch `brief/ev-organisers-fixtures` (the 8 pictured cases).

Never run `gh api`. Read briefs with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.
Start from the head of `claude/ev-organisers-fixtures` (aaa73217e or later). Push to that branch, not a new one.

## INVENTORY.md step (do this first)
Write `INVENTORY.md` (scratch, not committed): each of items 1-4 below, the file:line that draws it now, and whether the flag-off screen is touched (it must not be). End with a coverage count "N of 4".

## Changes (all behind flag `organiserMatchEventPage`; flag off must render exactly as before)
1. `src/modules/organiser/p3/v2/OrgSheet.tsx`, new-look branch: when the own-page lock applies (`lock` is set), do not show the line "An event needs at least one organiser." under the tiles. With no lock it still shows as now. The `off` reason still shows.
2. `src/modules/organiser/p3/v2/copyOrg.ts`: `allOnWhy` becomes exactly "Every live organiser page you run is already linked. To add another organiser page, ask the Bachata Calendar team." `comesOff` ends "Only the team can add them back." (was "put it back").
3. `src/modules/organiser/p3/v2/EveryBody.tsx`: the every-date tab's timeline does not show room names; the pictures do ("to 9pm · Beginner · Main room"). Pass `NightTimeline` a `mark` giving each session's room name, the same rule the night tab uses (`NightBody.tsx` around `roomList` / `roomOf`: venue has 2 or more rooms, name matched from the session's stored `venue_room_id`). Flag on only. Share that rule between the two files rather than copying it.
4. `src/modules/organiser/p3/r4/__fixtures__/`: cases `ev-o-other-off` and `ev-o-two-pages` must start from a two-room night, as in their pictures. Venue rooms "Main room" and "Studio". Sessions: "Beginners class" 20:00-21:00 Beginner, Main room, Ana and Marco (Marco invited); "Sensual class" 20:00-21:00 Intermediate, Studio, Sofia (not claimed); "Social" 21:00-02:00, Main room, DJ Leo. No James. Other cases unchanged. Seed the venue and room reads in the cache; no network.

## Tests
Update the tests that assert the old words or the old line. Add one test per item 1 (lock hides the line; no lock shows it), item 3 (room name shown with 2 rooms, not with 1) and item 4. Run the new tests against the old code first: they must fail.

Done when `npm run typecheck` has 0 errors in your files and `npx vitest run src/modules/organiser` and `npm run lint` pass. Commit, push, `[worker-done <ticket>]` in the last commit subject.
