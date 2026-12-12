# Fix round: website#3086

Size: 4 files, 40 lines
Design: owner-approved frozen mockup `night-timeline.html`, same cases and CSS as `docs/briefs/ev-shell-w2a.md`.

## First: INVENTORY.md
Before writing code, write `INVENTORY.md` (scratch file, do not commit): every state these four changes touch in the sheets (admin app, current Website `v2/StatusSheets.tsx` and `data/eventPage.ts`, public page), with file:line and any GAPs. End with a coverage count (items covered of items listed).

Work ON the existing branch `claude/ev-shell-w2a` (PR #3086). Do not open a new PR. All paths are under `src/modules/organiser/p3/v2`.

Read this brief with `git fetch origin brief/ev-shell-w2a-fix && git show FETCH_HEAD:docs/briefs/ev-shell-w2a-fix.md`. Never run `gh api`.

1. `eventStatus.css`: spacing does not match the drawing. In the drawing every paragraph and button is a direct child of a flex column with `gap: 10px`, so margins never collapse and the gap adds to every margin. Replace the `.ev2-sheet.evs-sheet .ev2-sheet-body` rule with `padding: 0; display: flex; flex-direction: column; gap: 10px;` and add `.ev2-sheet.evs-sheet .ev2-sheet-body > * { flex: none; }`. Check no wrapper element inside the body breaks this (a wrapper must not swallow the gap between its children); keep every other value.
2. `EventStatusSheets.tsx`: in the blocked sheet, `removeBlocked(p.message, p.today) ?? p.message` shows raw server text. Fall back to `That did not work. Nothing has changed.` instead.
3. `eventStatusModel.ts`: `soldLoading` contains a raw ellipsis character. Write it as `…`.
4. `__tests__/eventStatusSheets.test.tsx`: cover the fallback sentence in item 2.

Source files over 2 KB are edited via `scripts/safe-edit.py`. CI green. Push to the same branch with `[worker-done <ticket>]` in the last commit subject.
