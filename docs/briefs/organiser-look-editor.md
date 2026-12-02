Branch: claude/organiser-look-editor
Size: 4 files, ~230 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Editor v2 (edit a night, every-date tab, sheets) in the new look (group 4, part C) behind the Night switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, screen 8 (Edit night). Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `R4EventsV2.tsx`. Planner decision: this part is a LOOK-ONLY re-skin of the existing editor (colours, sizes, radius, headline). NO new menu screen, NO new flow, NO markup moves: every control, sheet, save, tab and chip stays exactly where it is today.

## What main lacks
- No skin for Editor v2 under `organiserLookNight` (switch already on main, `src/lib/featureFlags.ts`). `EditorV2.tsx` (187 lines) renders `<div className="ev2 ev2-page v2-page">`; every style is in `src/modules/organiser/p3/v2/v2.css` (287 lines) with accent #C2410C, white button text, 8px radius, 24px title. `V2Sheet.tsx` portals sheets to the body with class `ev2-sheet`. -- grep: organiserLookNight

## Files
0. Write the inventory first, commit as `docs/design/organiser-look-editor-INVENTORY.md`, BEFORE building: every CSS class in `v2.css` lines 109-287 that touches colour, size, radius or font (ev2-title, ev2-tab, ev2-chip, ev2-fact, ev2-btn*, ev2-input, ev2-pill, ev2-link, ev2-savebar, v2-r, v2-chg, hub tiles/cards in NightHub, sheet frame), the file:line of the rule, and what the new look sets. List GAPs (classes used by v2 components but defined elsewhere). End with a coverage count.
1. NEW `src/modules/organiser/p3/v2/look.css`: ALL rules scoped under `.ev2-look` and `.ev2-look.ev2-sheet` (a second class on the same node, higher specificity than v2.css; no `!important`). Tokens: muted text #5f5248; title 28px/700 line-height 1.15; primary button bg #f0703a, text #1d0a03, radius 15px, 17px/600, min-height 52px; secondary white with 1px #e4dbd2 border; danger white with red text; accent text on white #a8461a (tabs selected, chips on, links, undo, change links); border #e4dbd2; card radius 20px; page white; light only. Tap targets stay >= 44px in explicit px.
2. EDIT `EditorV2.tsx`: import `./look.css`; add class `ev2-look` to the root div only when `flags.organiserLookNight` (flags already imported). Flag OFF = byte-identical markup.
3. EDIT `V2Sheet.tsx`: add `ev2-look` to the sheet panel node only when `flags.organiserLookNight`. Flag OFF = identical.
4. NEW `src/modules/organiser/p3/v2/__tests__/editorLook.test.tsx`: TESTS FIRST (red, then build). Flag on: root has `ev2-look`; a sheet opens with `ev2-look`. Flag off: neither class present, DOM snapshot of the editor equals today. Read `look.css` as text and assert no `#C2410C` / `#c2410c` appears in it (new look never uses the old accent) and no `!important`. Every face renders: weekly this-night, every-date tab, one-off, cancelled night, draft (GoLiveBar), no dates, a sheet open.

## Must hold
Same reads, same commands, same save bar, same Undo, same routes. Saving an untouched record sends no command. Typed input never lost. Nothing in `v2.css` is edited (new look is additive). Sheets portalled outside `.ev2` still get the look via their own class. The R4 tab bar and header are not touched.

## Do not touch
supabase/**, workflows, scripts/**, .env*, `v2.css`, r4 files, editorModel.ts, saveNow.ts, command files, money files (PriceSheet logic, TicketsV2 logic; their markup stays), tab bar (group 6), Teacher/DJ dashboards.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/v2` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. PR body from template with "Verified on real data" and an honest "Not verified" (real shapes are walked by the orchestrator). Title `feat(organiser): Editor look (flag VITE_ENABLE_ORGANISER_LOOK_NIGHT off)`. Final commit subject ends `[worker-done <ticket>]`.
