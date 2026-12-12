# Home quiet chat row (part B) — INVENTORY

Renderers of the Home chat card checked: only the dancer app (`src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx`, mounted at `home/poster/PosterHomePlain.tsx:211` with `where="home"`, and in Nights). The admin app and the public page do not render it (admin repo is separate; no `PartyWeekPicker`/`PartyPosterCard` import outside `src/modules/dancer-app`).

Today = `PartyPosterCard.tsx` (poster branch of `PartyWeekPicker.tsx:~250`). New = `PartyQuietRow.tsx`.

| # | Field / state / option | Where today (file:line) | Today's words | Lands in new row |
|---|---|---|---|---|
| 1 | Title, tonight | PartyPosterCard.tsx h4 | Tonight's group chat | title: `Meet dancers tonight` (not joined) / `&#10003; You're in tonight's chat` / `Tonight's chat is open` / `Tonight's chat` (closed) |
| 2 | Title, other day | same | Saturday's group chat | same with weekday |
| 3 | Gold sticker (7 / N to go) | `.sticker`, joinedLine | 7 to open / N to go | right pill: `Waiting for 7` / `N more to open` |
| 4 | Big line, not joined | joinedLine | Plan it together. Opens at 7 dancers | line: `Join the group chat. It opens when 7 dancers are in.` |
| 5 | Big line, in <3 / null / >=7 | joinedLine | You're in. Opens at 7 dancers | line: `Opens when 7 dancers are in.` |
| 6 | Big line, in 3..6 | joinedLine | N more dancer(s) and it opens | pill `N more to open`; line as 5 |
| 7 | Count `N of 7 joined` | `.crowd` poster-count | 3 of 7 joined | GAP (by design): dropped, pill carries N |
| 8 | Open: big line | PartyPosterCard | Chat is open! | line `Chat is open!` |
| 9 | `In` stamp (poster-stamp) | `.yes` | In | GAP (by design): replaced by tick in title |
| 10 | Note, in | poster-note | We'll email you when it opens in this app. | small: `We'll email you when it opens.` |
| 11 | Note, not in / open | poster-note | Only chat members see your name. Mute or report anytime. | not joined: `Only chat members see your name.`; open: full line |
| 12 | Away line | poster-note | You're in for Saturday. | kept, same words, in small line |
| 13 | Closed line | `.msg.sm` | This night's chat has closed for you. | line, no small, no control |
| 14 | Join button | poster-join | Count me in / Join Saturday too | right control `Count me in`; `Join {weekday} too` when away |
| 15 | Leave link | poster-leave | Leave Saturday | underlined link in small line |
| 16 | Open chat button | party-open-chat | Open the chat | filled red right control |
| 17 | Other nights / Hide nights | poster-more | Other nights / Hide nights | small underlined link, kept |
| 18 | Day strip | poster-day-* | weekday + day, in marker | kept, rules copied under `.pq` |
| 19 | City picker block | poster-city-pick, party-city-row, party-cities-retry, party-join-loading | Join your city's group. / Could not load cities. Try again | kept, replaces right control |
| 20 | Busy disables | disabled={busy} | n/a | kept |
| 21 | Error text | PartyWeekPicker `party-week-error` | Could not join. Try again. / Could not leave. Try again. / That night has passed. Pick another. / You're already in the X group that night. | replaces line, role=alert, same testid; title and button stay |
| 22 | Loading line, week error, logged out/hidden | PartyWeekPicker | Loading this week… / null | unchanged (before the switch) |
| 23 | data-testid party-poster-card + data-state | PartyPosterCard | n/a | kept on new root |

GAPs: #7 count text and #9 stamp are dropped on purpose (brief + FEATURE silent decision 7); no other gap.

Coverage: 23 of 23 covered (2 deliberately replaced).

## Handover
Built: `nights/PartyQuietRow.tsx`, `nights/partyQuietRow.css`, switch in `PartyWeekPicker.tsx` (`quiet = where === 'home' && HOME_QUIET_ENABLED()`, `if (poster || quiet)`), `__tests__/partyQuietRow.test.tsx` (19 tests). 5 files.
Not built: nothing from the brief table. Rows use the `.pq` root, so the old `.ppc` styles are untouched.
Not verified: no 390x844 browser walk and no shot-diff against Look D (flag-on dev build with prod-shaped data not run); no real-data shape survey; `npm run lint` chain and `pre-ship` not run; `scripts/prepush-check.mjs` does not exist here. No PR opened (plain git only).
Note: while the cities query is loading, a not-joined dancer sees the city block's disabled loading button instead of `Count me in` (same as the old card).
Checks run on this head: vitest `screens/nights` 227 pass; `tsc --noEmit -p .` 0 errors; eslint on touched files clean; `check:mojibake` clean.
