# extra-date-s5-look: three CSS fixes (flag organiserExtraDate, off)

Branch: `claude/extra-date-s5-look` from `main`. CSS only. No copy, logic or markup changes.

Size: 2 files, 10 lines

Do not run `gh api` (permission prompt that never resolves). This brief: `git fetch origin brief/extra-date-s5-look && git show FETCH_HEAD:docs/briefs/extra-date-s5-look.md`.

All files are in `src/modules/organiser/p3/v2/`. Sizes are px only (phones use a 13.5px root).

## Fix 1: `.adf-why` uses the wrong font
`addDate.css`, last rule `.adf-fab, .adf, .adp-scrim { font-family: ... }`: `.adf-why` renders outside those three containers, so it falls back to the page font. Add `.adf-why` to that selector list.

## Fix 2: remove-sheet title touches "Close"
`removeExtra.css`: add `.ev2-sheet.rx1 .ev2-sheet-panel .ev2-sheet-head { gap: 12px; }`. The mockup (390px wide) has 12px between the title "Remove Tuesday 15 December?" and "Close". "Close" must stay on one line and must not shrink; a long title may wrap.

## Fix 3: floating button over a tall bottom bar
`addDate.css`: `.adf-fab-bar { bottom: calc(84px + env(safe-area-inset-bottom, 0px)); }` becomes
`.adf-fab-bar { bottom: calc(var(--tabbar-h, 64px) + env(safe-area-inset-bottom, 0px) + 11px); }`.
`eventShell.css` sets `--tabbar-h` to 73px on `.evs-page` (same 84px result as today) and 120px on `.evs-why` (131px). Check the button is a descendant of `.p3-frame` so it inherits the variable, and that `.adf-fab-bar` still wins over `.adf-fab` in the cascade.

## Checks
Run the existing extra-date unit tests, typecheck and lint. Walk at 390x844 if the preview tooling allows; otherwise say "not walked" in the PR body. PR body from the repo template, including the "Verified on real data" block.
