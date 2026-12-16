# BRIEF face-photo2 far fix: review BLOCK on PR #3408

Size: 3 files, 40 lines
Branch: claude/face-photo2-far (EXISTING branch of open PR #3408; add commits, no new PR).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8
Behind flags.facePhoto2. With the flag off, nothing changes.

## Inventory first
No new screen case and no copy change (coverage: 0 of 0 changed screens). No INVENTORY.md entry needed.

## Bug (docs/review/3408-r1.md on branch claude/review-3408-r1)
PhotoScreen.tsx passes scale = OUTPUT_SIZE / cropRect(...).side. For a crop over 1024px the scale is under 1,
so the 200px limit drops. The zoom square is cut from the 1024 output and saveZoomed uploads it as is, so a
tiny square (about 52px on a 4000px crop) can now be saved. main refused this.

## Deliverables
1. The scale never goes under 1: Math.max(1, OUTPUT_SIZE / side). Small photos still get "far" on their own
   pixels; large photos keep main's rule (zoom square at least 200px of the 1024 output).
2. Fix the tests in faceFrame.test.ts / photoFace2.test.tsx that assert the old large-source behaviour.
3. One test: a large source with a tiny face is refused "far"; a saved zoom square is never under 200px.
   It must fail on the current branch head.
