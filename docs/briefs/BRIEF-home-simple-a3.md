# BRIEF: Organiser Home job A3: knip fix on PR 3506 (drop two unused exports)

Brief-version: 2
Design: https://claude.ai/artifact/JMCTuiPTPHWs5xcVH1vs1G (FROZEN). Specs: docs/design/home-simple/spec-*.md.
Size: 1 file, 2 lines
Repo: 123constante/bachata-website. Base: the existing branch claude/home-simple-a (PR 3506): add one commit on top, no new branch, no new PR. Push and report. Never merge or approve.
Plan source: plans/FEATURE-home-simple.md. NO new switch; no database change.

## What main lacks
- Knip Guard is red on PR 3506: two exports in useR4Jobs.ts have no importer: isJobEditor and shortJobDay. -- grep: export (function|const) (isJobEditor|shortJobDay)

## What to build
0. INVENTORY: grep every importer of isJobEditor and shortJobDay across src/ (file:line) and note the result in docs/handover/home-simple-a.md before editing.
1. Remove the `export` keyword from isJobEditor and shortJobDay in src/modules/organiser/p3/r4/useR4Jobs.ts. If an importer exists, keep that one and drop the other. Change nothing else.
2. Run `npx knip` (or the repo's knip script) and the r4 __tests__ folder; both must pass.

FAILURE LIST (tested): none new; behaviour unchanged.

## Files
- src/modules/organiser/p3/r4/useR4Jobs.ts
- docs/handover/home-simple-a.md
