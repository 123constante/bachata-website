# Home row handover (PR #3854, branch claude/home-row-draw)

Done: every item in the brief is built. Code is at d9657af; the commit after it is this file only.
tsc run on d9657af: 0 errors in branch files.

Open:
- The PR body is still the bot's stub: `gh pr edit` is refused in the cloud session and the ticket forbids `gh api`. Paste the text below; both body checkers pass on it. Add the preview URL (Vercel's API is blocked from the sandbox).
- Not checked: the failed-feed sheet in a browser, map tiles and photos, CI results on the PR.

Next: paste the body, read CI, then the owner's phone test. The new colours (colour.css, soft.css) are a later PR.

Good to know: the picked day lives in `src/modules/home-map/pickedDay.ts`. `state.day` in useMapList is the old Calendar tab's day, not this one.

---

The home row is now All, Pick date, Near me, Festivals. Picking a day filters the list and the map pins, and the day stays in the address. Brief: `docs/briefs/home-row-draw.md` on `brief/home-row-draw`, version 2.

## What changed
- **Pick date:** month sheet, today to today+90, empty days greyed. Phone Back, Esc, the X and a tap outside all close it. The address is read after first paint, so the server page is unchanged; a past or bad day falls back to All.
- **Festivals in other cities:** shown only for a day they run, or in a search. The "further afield" section is gone.
- **Map card:** "N on Tue 29 Dec in London". Open map carries the day; past 10 days it opens on today and says "The map shows the next 10 days".
- **Bugs:** B1 a search with a day picked now offers "Search all dates". B3 Near me frames only venues on the map. Cancelled nights now look faded (the slide-in animation was forcing full opacity).
- **Added after seeing live data:** the "N today" chip skips cancelled nights and other cities, so it agrees with the list. Today it said "1 today" above "0 events".
- **Menu:** London parties, London classes. Tap kinds are wired for the new controls.

Tests changed, not loosened: the Today, Weekend, Party and Class expectations went because the brief removes those words (`whenKeys` and its tests went with them). Menu row counts went up by two.

## Verified on real data
- Shapes surveyed: live London feed, read-only counts: 318 rows over 90 days, 6 cancelled, 1 day where every night is cancelled, 21 festival rows (6 festivals), 17 rows from other cities, none without a place on the map.
- Checks run: browser walk of the production build on live data; unit suite in two halves (46,928 passed, 18 failed before the last small edits), then the failing files again with a working database address: 5 failures left, the same 5 on main; home tests rerun on the final code (313 passed). Table below.
- NOT verified: the failed-feed sheet ("Could not load dates") in a browser, only in a component test; map tiles and event photos (blocked in the sandbox); the Vercel preview; tap counts arriving in the database.

## Phone QA
- Sizes checked: 390x844, 360x844, 320x640 and 320x844, plus desktop 1280x800. No sideways spill; every row word fits and is 44px tall.
- Walked: home, open sheet, Back, pick a day, reload, open an event and Back, Near me, All, a far day to the big map, a past day, Birmingham, menu to London parties, desktop search ("4 matches", 4 rows).
- Not verified: a real phone; iPhone Safari.

## Taps
| Button | Destination | Source |
|---|---|---|
| All | clears the day and Near me | prototype |
| Pick date / the picked day | month sheet | prototype |
| Near me | sorts by distance; second tap cancels | prototype |
| Festivals | /festivals | prototype |
| Sheet: arrows, day, X, outside, Esc, Back | month, pick, close | prototype |
| Open map | big map on that day | prototype |
| Show all dates / Search all dates | clears the day | prototype |
| Try again (sheet) | reloads the feed | brief |
| Menu: London parties, London classes | /parties, /classes | prototype |

## CI jobs run locally
| Job | Result |
|---|---|
| typecheck (`tsc`), knip, integrity, BOM, mojibake, area isolation | pass |
| legacy-tables, legacy-program-rpcs, onboarding doors, image-widths, artifact policy, p3-specs, going-legacy | pass |
| build, chunk-cycles, EdgeTtl tests | pass |
| bundle-budget, first-load-requests, lazy-route-css | red, and red on main in this sandbox |
| p3-refusal-reasons, images, rpc-typing, wallclock-brand, lint:architecture | red, same output on main |
| phone suite: scroll-reset, site-nav-top, announce-banner | 12 pass, 6 fail on organiser pages, the same 6 on main |
| E2E smoke, P3 walks, rest of the phone suite, SEO, Lighthouse | not run locally |

Home route script grows about 1.7 KB gzipped.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCQDbeHbPnFx3ShwMn
