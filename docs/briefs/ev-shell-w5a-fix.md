# ev-shell W5a fix: clear the review BLOCK on website#3095

Repo 123constante/bachata-website. Work on the EXISTING branch `claude/ev-shell-w5a` (head 29cf90029). First step: merge `origin/main` into it (website#3094 has landed since). Never run `gh api`; use `git fetch` / `git show`.

Read the review first: `git fetch origin claude/review-3095-r1 && git show FETCH_HEAD:docs/review/3095-r1.md`.

Flag `organiserMatchEventPage` stays off. Flag off = today's DOM and today's save commands exactly. All paths under `src/modules/organiser/p3`. Px only, never rem; HTML entities in JSX; use scripts/safe-edit.py / safe-write.py.

Scope, at most 5 files and 400 lines: `v2/NightBody.tsx`, `v2/NightCard.tsx` (export only), `v2/EditorV2.tsx`, `v2/nightBody.css` if needed, `v2/__tests__/nightBody.flag.test.tsx`.

Size: 5 files, 300 lines

Design: frozen mockup https://claude.ai/artifact/RCiJEsLajfcnwbQVVro6xJ (night-timeline.html v66, cases ev-night and ev-one-night). This job changes behaviour only; change no look.

## Fix
1. BLOCKER. "Back to usual venue" builds an Undo from a copied, partial `BEFORE_OF` and sends `{venue_id, city_id: undefined}`. Export `backToUsualStep` from `NightCard.tsx`, call it from `NightBody`, delete the copy. Same behaviour as NightCard: a key with no reader means no Undo.
2. Done on an unchanged class or party saves nothing (compare `buildPayload(next)` with `buildPayload(original)`).
3. A failed programme save must not lose typed input: keep the session sheet open until the save returns ok, and show the failure where the person can see it. A retry reuses the same save hook (do not remount).
4. One-off draft: the go-live "fix" taps do nothing with the flag on (they switch to the `every` tab, which a one-off never shows). Make each tap open the matching sheet on NightBody, or fall back to today's fix screen. No tap may be dead.

## Tests (each must fail on the current head)
Save commands for back-to-usual venue (no half override), unchanged Done sends nothing, failed save keeps the sheet and its values, one-off draft fix tap opens something. Keep the flag-off cases.

## Not in this job
Person tags, one-off Name/Date/Music/Organisers rows, going row, tiles, quiet links, price per night. Do not add them.

## Done
Push to `claude/ev-shell-w5a`. Update `docs/briefs/HANDOVER-ev-shell-w5a.md` only if it stays within the 5 files; otherwise say what changed in the commit message.
