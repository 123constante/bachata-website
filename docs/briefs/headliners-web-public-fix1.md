# Festival headliners public block, review fix 1 (PR #2915)

Size: 2 files, 40 lines
Model: sonnet

Work ON branch `claude/headliners-web-public` (PR #2915 is open; push to it, open no new PR). Read this brief with
`git fetch origin brief/headliners-web-public && git show FETCH_HEAD:docs/briefs/headliners-web-public-fix1.md`.
Review: `docs/review/2915-r1.md` on `claude/review-2915-r1`. Write no migrations. Never run `gh api`.

Design: owner-approved mockup F, https://claude.ai/artifact/R3udxiMCD5XfPrmMHLntWL. Exact CSS values are in
`docs/briefs/headliners-web-public.md` ("Design spec") on this brief branch.

Inventory first (small, fix-only): before changing code, append to `docs/briefs/HANDOVER-headliners-web-public.md`
a short INVENTORY.md section listing each field, state and option the block shows (headliner photo, name, style, flag,
href; flag off, none picked, loading, 1 act, 6 acts, sheet open) with the `file:line` that handles it and any GAP.
The admin app and organiser screens are out of scope. End with a coverage count (covered / total).

## Files
- `src/components/festival/FestivalHeadliners.tsx`
- its vitest file

## Fix
1. BLOCK: `<style>{FESTIVAL_HEADLINERS_CSS}</style>` gets HTML-escaped by server render (`>` and `'`), which breaks the
   first paint and hydration. Use `dangerouslySetInnerHTML={{ __html: FESTIVAL_HEADLINERS_CSS }}` on the `<style>`, as
   `src/pages/FestivalDetail.tsx` already does (about line 2906). Check the sheet for the same pattern.
2. Grid side padding stacks on top of `.lineup`'s own 16px: remove the extra 16px so avatars are about 82px at 390px wide.
3. Grid has no max width: add `max-width: 420px; margin-left: auto; margin-right: auto` so desktop circles stay small.
4. Sheet close button must sit at `right:12px; top:8px` from the sheet corner (44px tap area kept).

## Test
Add one test: `renderToString` of the block contains no `&gt;` and no `&#x27;` inside the style element. Run it
against the unfixed code first and see it fail.
