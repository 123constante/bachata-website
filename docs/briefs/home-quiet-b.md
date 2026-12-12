# Brief B: Home quieter chat row (Website, flag off)

Branch: claude/home-quiet-chat
Size: 5 files, 390 lines
Lane: normal (look + words only; join/leave calls unchanged; no money, no DB). Builder: Sonnet.
Part A (rate row + switch) is merged (#3082). Owner clicked "Build this: Smaller" 2026-12-12. Mockup is FROZEN: any change to it needs the owner's click.

## Read first (do not build from a description)
`git fetch origin brief/home-quiet && git show FETCH_HEAD:<path>` (never `gh api`):
- `docs/design/home-quiet-mockup.json` (key `html`): tab "Look D", chat rows (classes `.D .chat`). Tab "Today" is the live look.
- `docs/briefs/home-quiet-spec-lookD.json`: measured boxes and styles at 390x844.
- `docs/briefs/home-quiet-FEATURE.md`: journeys, grid, silent decisions.
Also read `home/rateQuiet.css` (the rate row's shape; the chat row must match it: rule, padding, margins, fonts) and `nights/PartyPosterCard.tsx`, `nights/PartyWeekPicker.tsx`.
Poster fonts and colour vars (`--b-ink`, `--b-red`, `--b-mute`, `--b-stub`, gold `#eda823`). Explicit px only.

## Step 0: INVENTORY.md first (before building)
Write `docs/handover/home-quiet-b-INVENTORY.md` (NOT docs/briefs: a guard goes red): every field, state and option of the Home chat card in the current Website (admin app and public page do not render it; say so after checking), file:line cited, today's words, and where each lands in the new row. List every GAP. End the file with a coverage count (N of N covered). Commit it before drawing or building.

## Switch
Inside `Picker`: `const quiet = where === 'home' && HOME_QUIET_ENABLED();` (from `../home/homeQuiet`). When quiet, render the new `PartyQuietRow` whether or not the poster-card flag is on. It uses the same data, handlers, silent-city join and city pick as the poster branch (`if (poster || quiet)`). Not quiet (flag off, or `where="nights"`): today's output, unchanged. Loading line, week-error and hidden/logged-out behaviour unchanged.

## Row: new `nights/PartyQuietRow.tsx` + `partyQuietRow.css` (classes `pq-*`)
One row: left text (title, line, small), right one control. `{when}` = `tonight` when the day is today, else the full weekday (`Saturday`).

| state | title | line | small | right |
|---|---|---|---|---|
| not joined | Meet dancers {when} | Join the group chat. It opens when 7 dancers are in. | Only chat members see your name. | outlined red `Count me in` |
| in, joined null or <3 or >=7 | tick + You're in tonight's chat / You're in Saturday's chat | Opens when 7 dancers are in. | We'll email you when it opens. + `Leave {weekday}` underlined | gold pill `Waiting for 7` |
| in, joined 3..6 | same | same | same | gold pill `{7-joined} more to open` (`1 more to open`) |
| open | Tonight's chat is open / Saturday's chat is open | Chat is open! | Only chat members see your name. Mute or report anytime. | filled red `Open the chat` |
| left or closed | Tonight's chat / Saturday's chat | This night's chat has closed for you. | none | none |

- An error (`err` from the picker: join, leave, night passed, other city group) REPLACES the line, `role="alert"`, `data-testid="party-week-error"`. Title and button stay.
- Keep today's `data-testid`s: `party-poster-card` (with `data-state`), `poster-join`, `poster-leave`, `party-open-chat`, `poster-more`, `poster-day-*`, `poster-city-pick`, `party-city-row`, `party-cities-retry`, `party-join-loading`.
- Not drawn, so kept with today's words and logic, under the row or at the end of the small line: `Other nights` / `Hide nights` (small underlined link) and its day strip; `You're in for Saturday.` + `Join {weekday} too` when in for other nights; the city picker block (replaces the right control); busy disables controls.
- The day strip and city buttons are styled under `.ppc` today: copy only those rules into `partyQuietRow.css` under the new class. Do not edit `partyPosterCard.css` or `PartyPosterCard.tsx`.
- Entities in JSX (`&rsquo;`, `&#10003;`), never raw Unicode punctuation.

## Tests (new file only: `nights/__tests__/partyQuietRow.test.tsx`; existing tests unchanged and green)
Table over every state row above incl. joined null, 0, 2, 3, 6, 7; tonight vs weekday; join fail and leave fail text; `where="nights"` with the flag on = old card; flag off = old card; logged out = nothing.

## Rules
- At most 5 files: `PartyQuietRow.tsx`, `partyQuietRow.css`, `PartyWeekPicker.tsx`, the test, the INVENTORY.md (handover notes go at its end). If it does not fit, stop and say so.
- Source over 2 KB: `scripts/safe-edit.py` / `safe-write.py`. Run tsc, the new and existing party tests, `check:mojibake`, and every applicable CI step.
- Do not merge. The INVENTORY.md ends with built / not built / not verified.
