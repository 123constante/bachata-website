# BRIEF face-photo2 s2 fix: four review findings on the upload box

Fix-of: #3356
Size: 3 files, 80 lines
Branch: claude/face-photo2-s2 (already exists and has the open PR #3356; push to it, open no new PR).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16).
Review: branch claude/review-3356-r1, file docs/review/3356-r1.md. Specs: branch brief/face-photo2-s2, docs/design/face-photo2/.

## Inventory first
Before coding, list in your done note which specs each fix touches (11, 12, 14, 19, 21, 22) and confirm each after.

## Fix (all in the facePhoto2 path only; with the flag off nothing may change)
1. `src/components/profile/AvatarUpload.tsx` around line 207: a new pick that fails `validateImageFile` must also drop the older refused file (`refusedRef.current = null`), so ticking the couple box never re-checks and uploads the old photo. `tickCouple` must still re-check the current refused photo. Add a test that fails without the fix.
2. Same file, lines 333 and 356: "Upload Photo" button is 48px high with a 6px margin above the hint (specs 11, 12, 14, 19, 21, 22).
3. Same file, line 284: the empty disc is rgba(136,136,136,.267) as in specs 11/19/21/22, on the facePhoto2 path only.
4. A couple-tick re-check that refuses again must not count as a second refusal: "Message us" appears only after two refused photos (specs 21/22 show no link). Add a test.

Do not touch the callers of AvatarUpload (next slice).

## Done
Tests green, tsc 0 errors in branch files, update the PR body handover block in docs/handover/ if a line became untrue.
