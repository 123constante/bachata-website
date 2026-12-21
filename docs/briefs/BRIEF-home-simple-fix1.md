# BRIEF home-simple fix1: match spec-17 draft Home and the More row

Brief-version: 2
Repo: 123constante/bachata-website.

Base: existing branch claude/home-simple-a (PR 3506, head ea988fe81). Add commits on top. No new branch, no new PR.
Model: sonnet. Kind: ui.
Size: 3 files, 120 lines

## Why
Dell walk of PR head ea988fe81 (WALK organiser, 390x844) vs spec-17 `draft-no-photo` = DIFFERS:
- Hero heading "Put it live to sell tickets": live y 91.8, spec y 140.9.
- Hero sub "Add a cover photo first.": live y 135.4, spec y 184.5.
- "More: drafts, events, your profile": live a 44px button at y 256.5 (margin 13.5px / -12.5px); spec a text row, 18.9px tall, y 318.1, margin-top 26px.

## What main lacks
- Draft-no-photo hero and More row do not match spec-17 (y positions, More row as a 18.9px text row). -- grep: R4HomeMore

## Files
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/R4HomeMore.tsx
- src/modules/organiser/p3/r4/r4HomeMatch.css (only if needed)
- tests next to them

## Spec (source of truth)
origin/brief/home-simple: docs/design/home-simple/spec-17.md (and mockup.html.md). Use the CSS, sizes and text exactly as the spec gives them. Do not guess from a description.

## Do
1. Read spec-17 and the More row part of spec-23..25 from origin/brief/home-simple.
2. Fix R4HomeMatch.tsx and R4HomeMore.tsx (and r4HomeMatch.css if needed) so the draft hero and the More row match spec-17 at 390x844: heading, sub, button, More row sizes, margins and y positions.
3. Do not change any other hero face, bell, Switch pill or sheet.
4. Add or update a test that asserts the spec-17 text and sizes.

## Not in scope
- Walk runner (steps.ts, wait-for text). That is test tooling, not app code.
- The other states. They get their own walk later.

## Tests to run
Only the touched folders: `npx vitest run src/components/account/profiles src/modules/organiser/p3/r4`. Do not run the walk. Do not touch any other folder.

## Done
- Commit ends with `[worker-done <ticket>]`.
- Report: files changed, test result, and the spec-17 values you matched.
- Not verified: say so if the browser walk was not run.
