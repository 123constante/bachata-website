# Brief: front door for organisers, fix batch 4 (9 type errors in doorModel.ts)
Brief-version: 2
Branch: claude/organiser-doors-build
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch and same PR (#3571).
Size: 1 files, 5 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; the mockup is FROZEN).

## Inventory first
Before you change anything read, on your branch: src/modules/organiser/doors/doorModel.ts (`setupPayload` and the type of `Answers.venue`). Run `npm run typecheck` and keep the output.

## Goal
`setupPayload` adds 9 type errors: `v.id !== null ? ... : ...` does not narrow the venue union because strict mode is off.

## What main lacks
- extends: the set-up payload type-checks with strict mode off. -- src/modules/organiser/doors/doorModel.ts

## Files
- src/modules/organiser/doors/doorModel.ts

## What to build
1. Narrow in a way that works with strict off (for example `'lat' in v`). The payload sent must be exactly as today, for a listed venue, a new venue and no venue. No casts to any, no ts-ignore.
2. Run `npm run typecheck` before and after: no error left that main does not also have. Run the unit tests of src/modules/organiser/doors and eslint on the file.

## Six situations
No screen or word changes.
- Signed out: unchanged.
- No signal: unchanged.
- Reload or Back: unchanged.
- Second save: unchanged.
- Account type: unchanged.
- Off or not loaded: unchanged.

## Do NOT touch
Any other file, database, workflows, .env files, prototype folders.

## Done when
- `npm run typecheck` shows no error in doorModel.ts and the doors unit tests pass.
- The last commit subject ends with the [worker-done ...] marker.
