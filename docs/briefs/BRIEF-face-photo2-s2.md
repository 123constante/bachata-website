# BRIEF face-photo2 s2: the upload box behind facePhoto2, with the couple tick

Size: 5 files, 400 lines
Branch: claude/face-photo2-s2 (from origin/main).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16).

## Inventory first
Before coding, write the INVENTORY.md coverage count in your done note: specs 11, 12, 13, 14, 19, 20, 21, 22 (N of 8 built). Spec files are on this brief's branch under docs/design/face-photo2/ (`git fetch origin brief/face-photo2-s2`). Do not commit them to your branch. Sizes are px, not rem.

## Files
1. `src/components/profile/FacePhotoParts.tsx`
2. `src/components/profile/AvatarUpload.tsx`
3. `src/components/profile/useFaceRefusal.ts`
4. `src/components/profile/ZoomConfirm.tsx`
5. One test file for the new behaviour (next to the other profile component tests).

Everything new is behind `flags.facePhoto2`. With it off, `flags.facePhoto` on or off behaves exactly as today. Both switches can be on: facePhoto2 wins.

## 1. FacePhotoParts
- New rule (facePhoto2 only): "Just you. A close photo of your face." 15/21 700.
- New examples (facePhoto2 only): four 62px tiles, radius 10, 3px border (green rgb(47,163,92) for Yes, red rgb(224,69,58) others), captions 12/17 centred: "Yes", "Too far", "Not a group", "Not a drawing"; row is space-between, gap 6. Drawings (viewBox 0 0 100 100, background #c9d6dd): Yes = the existing Person large (head radius about 23, centre 50,44); Too far = Person small (radius 9, centre 50,38); Not a group = two Persons (radius 15 at 30,44 and 70,42, different hair and shirt); Not a drawing = this body:
```
<circle cx="50" cy="52" r="30" fill="#f5c9a8" stroke="#000" stroke-width="3"/><circle cx="39" cy="48" r="9" fill="#fff" stroke="#000" stroke-width="2"/><circle cx="61" cy="48" r="9" fill="#fff" stroke="#000" stroke-width="2"/><circle cx="39" cy="49" r="5"/><circle cx="61" cy="49" r="5"/><path d="M38 66q12 10 24 0" fill="none" stroke="#000" stroke-width="3"/><path d="M18 46q6 -34 34 -30t30 30q-30 -18 -64 0z" fill="#c2378c" stroke="#000" stroke-width="3"/>
```
- `FaceRefusal` when `words` is given (only facePhoto2 callers pass it): no outer red box and no red text. A row, gap 12, items centred: the refused photo 102x102, 3px red border, radius 10, object-fit cover; the words 15/21 400 in the inherited colour. The "Think this is wrong?" link stays as today. Without `words`, unchanged.
- New `CoupleTick({ checked, onChange, disabled, tone })`: a real checkbox with its label "We are a couple act"; row min-height 44, gap 10, 15/21 700; box 26x26, radius 5, 2px border #999; ticked: background and border rgb(47,163,92) with a tick mark.

## 2. AvatarUpload with facePhoto2
New optional prop `allowCouple?: boolean` (default false; teacher callers get it in a later slice).
- Layout: new rule, new examples (hidden once a photo is accepted), today's photo row (specs 11, 12), then the refusal and the tick.
- Pick: `validateImageFile`, then `frameFacePhoto(file, { faces: coupleTicked ? 2 : 1 })` from `@/lib/faceFrame` while the button reads "Checking your photo&hellip;".
  - `ok` or `unchecked`: upload the file (as today).
  - `zoom`: show `ZoomConfirm` in place of the whole block (spec 13; couple: spec 20, `faces={2}`). Upload the zoomed `blob` only on "Use this photo" (file name ends .jpg). "Choose another photo": back to the block and open the file picker. An upload error keeps the zoom screen so "Use this photo" can be tried again.
  - `refused`: `FaceRefusal` with `words={frameWords(reason, false)}` (specs 14, 19, 21, 22). The current photo is never replaced.
- Couple tick: only when `allowCouple`, and only after a `many` refusal; then it stays. Ticking or unticking re-checks the same refused file.
- `onBusyChange(true)` stays on from the pick until the upload ends, the pick is refused, or "Choose another photo"; this includes the whole zoom-confirm step, so a caller cannot save meanwhile. Keep today's rules for unmounting.
- Help link from the second refusal, as today. Counting is already inside `frameFacePhoto`; add none.
- Every async result is ignored if a newer pick started or the component unmounted.

## 3. useFaceRefusal
Make the verdict type generic (default unchanged) so it can hold a frame reason. No behaviour change.

## 4. Two review fixes in ZoomConfirm
The h3 gets `letterSpacing: 'normal'` (global CSS sets -0.02em). Fix the eslint error `react-hooks/set-state-in-effect` (about line 25) without breaking object URL create/revoke under React StrictMode.

## Tests
Switch off: unchanged behaviour. On: ok uploads the file; zoom uploads nothing before "Use this photo" and then uploads the zoomed blob; "Choose another photo" uploads nothing and releases busy; refused keeps the value and shows the words; the tick appears only with `allowCouple` after `many` and re-checks with faces 2; upload error on the zoom screen allows retry.

## Done
Touched tests, `tsc`, eslint on your files, and the CI checks that apply, all green. No new flag. Fill the PR body's "Verified on real data" and "Phone QA" sections if you can edit it; else put the text in your done note.
