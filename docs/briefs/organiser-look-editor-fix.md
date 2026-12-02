Branch: claude/organiser-look-editor
Size: 2 files, ~40 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix PR #2704 review (Editor look, same branch, same PR)

Independent review of #2704 = FAIL (docs/review/2704-r1.md on branch claude/review-2704-r1). Push to the SAME branch `claude/organiser-look-editor` (PR #2704). NEVER run `gh api`. Look-only; flag OFF stays byte-identical.

## What main lacks
- The editor look files are not on main yet (they live in PR #2704): `src/modules/organiser/p3/v2/look.css`, `editorLook.test.tsx`. -- #2704

## Files
1. `look.css` M1: a DISABLED Save button must not look active. `.ev2-look` save-button rule (look.css ~line 39) beats the grey disabled rule in `src/modules/organiser/p3/r4/r4.css` ~line 45. Add a `:disabled` / `[disabled]` rule under `.ev2-look` for the save button AND the Undo button (look.css ~line 49 beats r4.css ~line 65): grey background / `opacity: .5`, no accent colour, same selector specificity or higher. Read r4.css lines 40-70 first.
2. `look.css` M2: "Put it live" on a draft uses `.v2-btn` (`GoLiveBar.tsx:84`, styled `#C2410C` white text in v2.css ~line 84) and has no look rule. Add `.ev2-look .v2-btn { background: #f0703a; color: #1d0a03; border-radius: 15px; min-height: 52px; font-size: 17px; font-weight: 600; }` (and its `:disabled` state grey). The grey not-ready state is inline and still wins: check it does.
3. Tests in `editorLook.test.tsx` (write first, see red): read look.css as text; assert a disabled rule exists for the save and undo buttons and that `.ev2-look .v2-btn` is present with `#f0703a`; render a draft night with flag on and assert the GoLive button sits inside `.ev2-look`. Update `docs/design/organiser-look-editor-INVENTORY.md` with the two missed classes (`.v2-btn`, disabled states).

## Do not touch
Everything else. `v2.css`, r4.css, TSX markup, supabase/**, workflows, scripts/**.

## Done when
`npx vitest run src/modules/organiser/p3/v2` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Update the PR body (keep Verified on real data, honest Not verified). Final commit subject: `fix(organiser): Editor look review fixes [worker-done <ticket>]`.
