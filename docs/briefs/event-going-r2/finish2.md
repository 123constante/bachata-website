# Event page round 2, job 3: screen check and browser walk on PR #3486 (look change, no switch)

Brief-version: 2
Branch: claude/event-going-r2
Fix-of: #3486
Size: 12 files, ~500 lines (one screen, cannot be split)
Model: opus
Base: the branch head 61da23b82 (merge origin/main if it moved)
Design: docs/design/event-going-r2/mockup.md on branch brief/event-going-r2 (frozen, owner said "build this")

Two earlier workers ended PARTIAL without ever running the screen check. It is the point of this job: do it first, not last.

## Read first
- `docs/handover/event-going-r2.md` on this branch (done / left).
- `git fetch origin brief/event-going-r2`, then `git show FETCH_HEAD:docs/briefs/event-going-r2/brief.md` and `FETCH_HEAD:docs/design/event-going-r2/spec/_index.json`. All rules of the first brief apply. Never run `gh api`.
- `docs/screen-check.md`, `scripts/screen-check.cases.mjs` (case shape and `rpc` map).

## Left to do (in this order, push after each with [skip preview])
1. Stage one case first (`full-page`). Fixture: find what the event page reads (the page snapshot RPC on `event_view_p5` data; `tests/e2e-attic/cancelled-occurrence-proof.spec.ts` shows an older snapshot mock, the current RPC name is in the code). Fake data matching the mockup texts. All network stubbed.
2. Write `scripts/screen-check.event-r2.cases.mjs` for every key in `_index.json`; run `scripts/screen-check.mjs` and fix the CODE until the changed parts exit 0. Never edit the comparer. An exception needs a written reason: browser defaults, fake-data text, a stand-in for the unchanged page, or the flag SVG in place of the emoji (CityBlock.tsx). Never hide something a person can see. A case you cannot stage or match: leave it failing and say why.
3. Look at every case PNG yourself next to the spec PNG (`page-r2d` shots in the spec folder if present, else the mockup) and fix visible differences, including the share icon position.
4. Browser walk at 320, 390, 768, 1280: long venue name and address wrap, share icon covers nothing.
5. INVENTORY.md (not committed) with coverage count. knip, `npm run lint`, `npm run typecheck`, `npm run test:unit`.

## Done
`docs/handover/event-going-r2-pr-body.md` updated (keep its two headings): coverage count, final screen-check output, anything not matched and why. Delete `docs/handover/event-going-r2.md` when nothing is left. PARTIAL only if something is really left, with the exact next step.

## What main lacks
- changes: screen-check cases for the event page round 2, look fixes it finds -- grep: screen-check.event-r2

## Files
scripts/screen-check.event-r2.cases.mjs
src/modules/event-page/bento/EventTopBoxes.tsx
src/modules/event-page/bento/BentoPage.tsx
src/modules/event-page/bento/blocks/DateBlock.tsx
src/modules/event-page/bento/blocks/CityBlock.tsx
src/modules/event-page/bento/blocks/VenueBlock.tsx
src/modules/event-page/bento/blocks/CoverBlock.tsx
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/components/AuthPromptModal.tsx
docs/handover/event-going-r2-pr-body.md
docs/handover/event-going-r2.md
