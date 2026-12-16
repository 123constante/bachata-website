# BRIEF face-photo2 s1: the zoom-confirm block + two framing fixes

Size: 5 files, 400 lines
Branch: claude/face-photo2-s1 (from origin/main).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16).

## Inventory first
Before coding, write the INVENTORY.md coverage count in your done note: the cases this slice draws (specs 2, 9, 13, 17, 20, 25: one shared block; refusal words from 3, 6, 21, 22), N of N built. Spec files are on this brief's branch under docs/design/face-photo2/ (`git fetch origin brief/face-photo2-s1`). Do not commit them to your branch.

## Files
1. NEW `src/components/profile/ZoomConfirm.tsx`.
2. NEW test for it (next to the other profile component tests).
3. `src/components/profile/FacePhotoParts.tsx`.
4. `src/lib/faceFrame.ts`.
5. `src/lib/__tests__/faceFrame.test.ts`.

No callers in this slice. Nothing changes on any live screen.

## 1. ZoomConfirm
Props: `original: Blob`, `zoomed: Blob`, `faces: 1 | 2`, `tone: FaceTone`, `busy?: boolean`, `onUse(): void`, `onChooseAnother(): void`. It makes its own object URLs and revokes them on change and unmount. Nothing uploads here.
Build from the specs exactly, sizes in px (not rem): vertical gap 14; h3 18px/21px 700 "We zoomed in on your face" (`faces: 2`: "We zoomed in on your faces"); a centred row, gap 12, items vertically centred: the original 90x90 radius 10 (object-fit contain) captioned "Your photo", an &rarr;, the zoomed image 150x150 round captioned "Your profile" (captions 12px/17px, centred); button "Use this photo" 48 high, radius 8, 15px 700; button "Choose another photo" 48 high, radius 8, 1px border, 15px 400; both full width. Dark colours are in the spec (text 245, primary button bg 245 with text 17, border 119); for `tone="light"` invert the way `FaceRefusal` does. The surrounding card/sheet belongs to the caller. While `busy` both buttons are disabled. HTML entities in JSX, not raw punctuation.

## 2. Refusal words for the new reasons
Export `frameWords(reason: FrameRefusal, canZoom: boolean): string` and give `FaceRefusal` an optional `words` prop that replaces the verdict text. Existing wording and behaviour with no `words` prop stay identical (the old switch is live).
- none: "We can't see a real face. Choose a clear photo of you."
- many: same as today's `many`.
- cut: same as today's `cut` (respects canZoom).
- far: "You're too far away. Choose a closer photo."
- one-small: "One face is too small. Choose a closer photo of you both."
- too-many: "Only the two of you, please. Choose another photo."
(Use the curly apostrophe escapes as the file already does.)

## 3. Framing fixes (independent review of s0)
a. Today the detector only looks at the centre square (plus the top square for portrait), so a face off-centre in a landscape photo returns `none`, and a couple loses the partner outside the square. Fix: when no face is found, or `faces === 2` and fewer than 2 are found, also run the detector on the other end squares (landscape: left and right; portrait: top and bottom), convert to original pixels and merge, dropping duplicates of the same head (centres closer than half the smaller box width). `judgeFrame` rules unchanged, so an off-centre face now gives `zoom`.
b. The zoom fit check allows no slack, so a box 1px past the square edge returns `cut`. Allow 1px on that check (both the one-face and couple paths).
Tests: off-centre face in a landscape image with a mocked detector gives `zoom`; a couple split across the two halves finds both; the duplicate drop; the 1px boundary. Existing rows stay green.

## Done
`npx vitest run` for the touched tests, `tsc`, and the CI checks that apply, all green. No new flag (facePhoto2 exists).
