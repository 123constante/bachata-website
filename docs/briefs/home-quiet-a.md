# Brief A: Home quieter rate row + the switch (Website, flag off)

Branch: claude/home-quiet-rate
Size: 5 files, 150 lines
Lane: normal (look + words only; no money, no save, no DB). Builder: Sonnet.
Owner: "Do you think each section should have a title? ... Mentor me." Then picked Look D. Owner clicked "Build this: Smaller" 2026-12-12. Mockup is FROZEN: any change to it needs the owner's click. Part B (the chat card) is a separate brief that follows; do NOT touch the chat card here.

## Read first (do not build from a description)
Fetch with `git fetch origin brief/home-quiet && git show FETCH_HEAD:<path>` (never `gh api`):
- `docs/design/home-quiet-mockup.json` (key `html`): frozen mockup. Tab "Look D" is the target; tab "Today" is the live look.
- `docs/briefs/home-quiet-spec-lookD.json` (measured boxes/styles at 390x844; elements with cls `rate`, its `h4`, `p`, `.b`) and `home-quiet-spec-today.json`.
- `docs/briefs/home-quiet-FEATURE.md` (journeys, grid, done sentences).
Use live poster fonts and colour vars (`--b-ink`, `--b-red`, `--b-stub`); take sizes/weights/spacing/words from the spec. html font-size is ~13.5px on phones: use explicit px.

## Step 0: INVENTORY.md first (before building)
Write `docs/briefs/home-quiet-a-INVENTORY.md`: every field, state and option the Home rate invite shows today (current Website only; admin and the public page do not render it): file:line, today's words, and the mockup case (Look D `rate` row) that replaces it. Known: `RateInvite.tsx` (h4, p, `Link` with `rl-btn rl-primary`), `rateList.css` rules `.rl-intro`, `.rl-btn`, mounted at `poster/PosterHomePlain.tsx` behind `DANCER_RATE_ENABLED()`. List any GAP. End the file with a coverage count (N of N rate-invite elements covered).

## Flag
`VITE_ENABLE_HOME_QUIET`, ON only when exactly `'true'`. New file `src/modules/dancer-app/screens/home/homeQuiet.ts` exporting `HOME_QUIET_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_HOME_QUIET === 'true'` (function read at call time so tests can stub env). Flag off = byte-for-byte today's markup and classes.

## What changes when ON: `RateInvite.tsx` only (Home; the Nights rate list `RateList.tsx` and its `.rl-*` rules stay UNTOUCHED)
Rate invite becomes ONE row: top rule 2px ink, no box, no shadow. Left: `Went out lately?` (15px, 800) over `Rate the dancing at the events you went to.` (12px, muted). Right: outlined red pill button `Rate an event` (36px high, 14px, 800, 2px red border, transparent fill). Same words, same link (`nightsTab()`), same `data-testid`s. Use NEW class names (`rq-*`) in a new css file `home/rateQuiet.css` (do not edit `rateList.css`). Match the `rate` case in spec lookD.json (box 360 wide, row 73px tall incl. padding 10px 2px).

## Tests (new file only; existing tests untouched and green with flag unset)
`home/__tests__/RateInviteQuiet.test.tsx`: flag off = old markup (`.rl-intro` present); flag on = new row, same words, link goes to the Nights tab path, no `.rl-intro`.

## Rules
- Entities in JSX (`&mdash;`, `&rsquo;`), never raw Unicode punctuation. Source over 2 KB: `scripts/safe-edit.py` / `safe-write.py`.
- Max 5 files (`homeQuiet.ts`, `RateInvite.tsx`, `rateQuiet.css`, the test, and one spare) and 400 lines. If it does not fit, stop and say so.
- Do not merge. PR body per `~/.claude/docs/pr-body-template.md` style; "Verified on real data: not verified (no prod access); flag off by default".
- Handover: `docs/briefs/home-quiet-a-handover.md` (built / not built).
