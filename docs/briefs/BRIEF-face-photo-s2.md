# BRIEF face-photo s2: the check in AvatarUpload (behind flags.facePhoto)

Size: 3 files, 380 lines. Branch: claude/face-photo-s2 (from main; main already has src/lib/facePhoto.ts).
Mockup is frozen and owner-approved. Match it exactly at 390x844. With the flag OFF nothing changes (same DOM, same requests).

## What
`src/components/profile/AvatarUpload.tsx` only (callers are NOT edited in this slice). When `flags.facePhoto` is on:
1. Picked file passes `validateImageFile`, then `await checkFacePhoto(file)` BEFORE `uploadToR2`.
2. `ok` or `unchecked`: upload as today.
3. `none|many|small|cut`: no upload, `onChange` not called (old photo stays), show the refusal box. No toast.
4. `onBusyChange(true)` covers check plus upload. While CHECKING the upload button reads `Checking your photo&hellip;` (no spinner, no icon), is disabled, and the avatar is a plain empty disc when there is no photo.
   While uploading, unchanged ("Uploading...").
5. Upload error: toast as today.
6. Reset the file input value after each pick, so picking the same file again re-checks.
7. A component that unmounts during a check uploads nothing and calls neither onChange nor a toast. A second pick cannot start while one runs.
8. `value` removed via the X, or a new pick, clears the refusal box. The refusal count lives in component state (resets on leaving).

New presentational parts in `src/components/profile/FacePhotoParts.tsx` (later slices reuse them): `FaceRule`, `FaceExamples`, `FaceRefusal`, `faceWords(verdict, canZoom)`, plus `FACE_RULE`.
Props: `FaceRefusal({ verdict, photoUrl, canZoom, tone: 'dark'|'light', showHelp })`. `photoUrl` = object URL of the REFUSED file (revoke it when replaced or unmounted).

## Strings (HTML entities in JSX; curly apostrophes)
- Rule: `Just you. Your whole face, looking at the camera.`
- none: `We can&rsquo;t see your face. Choose a clear photo of just you.`
- many: `We found more than one person. Choose a photo of just you.`
- small: canZoom `Your face is too small. Zoom in or choose a closer photo.` else `Your face is too small. Choose a closer photo.`
- cut: canZoom `Your whole face isn&rsquo;t in the picture. Drag to fit your face in, or choose another photo.` else `Your whole face isn&rsquo;t in the picture. Choose another photo.`
- AvatarUpload uses canZoom=false.
- From the 2nd refusal on: a button/link `Think this is wrong? Message us` opening WhatsApp (new tab): `whatsAppWith("Hi! My photo was refused on Bachata Calendar and I think that is wrong.")`. `whatsAppWith` is in src/lib/auth-otp-routing.ts (export it if needed). No photo, name or id in the text.

## Layout (px values, NOT rem: html font-size is ~13.5px on phones)
Order, column with 14px gaps: rule, examples, existing avatar+button row, refusal box, message link.
Examples are hidden once a photo was accepted in this visit. Rule stays.
- rule: 15px/21px, weight 700.
- examples row: flex, gap 10px, centred. Each figure 70px wide, text 12px/16.8px centred, captions `Yes`, `Not a group`, `Not a view`.
- thumb: 62x62, radius 10px, overflow hidden, margin 0 auto 3px, 3px border #2fa35c (Yes) or #e0453a (the two others).
- refusal box: role="alert", grid `auto 1fr`, gap 12px, align centre, 2px border #e0453a, radius 12px, padding 10px. Its thumb 74x74, no margin, 3px #e0453a border, image object-fit cover.
- refusal text: 14px/19.6px weight 700; colour #ff7a6b on dark, #b3261e on light. Detect tone from the theme the component sits in; if the app is dark only here, use dark and say so.
- message link: full width, centred, underlined, 15px/21px, min-height 44px, padding 8px 0, inherits colour.

## Example pictures (drawn, not real people; render as SVG, viewBox 0 0 100 100, preserveAspectRatio xMidYMid slice)
Background rect 100x100 #c9d6dd. Person = this function (x,y,r,hair):
```js
'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#e8b48c"/><path d="M'+(x-r)+' '+y+'a'+r+' '+r+' 0 0 1 '+(2*r)+' 0q-'+r+' -'+(r*.9)+' -'+(2*r)+' 0z" fill="'+h+'"/><circle cx="'+(x-r*.35)+'" cy="'+(y+r*.05)+'" r="'+(r*.09)+'" fill="#222"/><circle cx="'+(x+r*.35)+'" cy="'+(y+r*.05)+'" r="'+(r*.09)+'" fill="#222"/><path d="M'+(x-r*.35)+' '+(y+r*.45)+'q'+(r*.35)+' '+(r*.3)+' '+(r*.7)+' 0" stroke="#8a3b2a" stroke-width="'+(r*.09)+'" fill="none"/><path d="M'+(x-r*1.7)+' '+(y+r*3.4)+'q0 -'+(r*2.2)+' '+(r*1.7)+' -'+(r*2.2)+'t'+(r*1.7)+' '+(r*2.2)+'z" fill="#3b6ea8"/>'
```
- Yes: person(50,42,21,#3a2317)
- Not a group: person(30,46,15,#3a2317) + person(70,42,15,#111)
- Not a view: `<circle cx="72" cy="28" r="11" fill="#f5b942"/><path d="M0 100L32 48l20 30 16-20 32 42z" fill="#4c7a5a"/>`
Write as JSX elements, not innerHTML.

## Tests (table-driven, mock checkFacePhoto and uploadToR2)
flag off: no rule/examples, check never called. Flag on: each verdict (upload or not, words, onChange untouched on refusal); second refusal shows the help link; button text and disabled while checking; unmount during check uploads nothing; same file picked twice checks twice.
Existing src/components/account/profiles/__tests__/avatarSurfaces.test.tsx stays green.

## Not in scope
Callers' Save/Continue busy wiring, dancer photo screen, raffle, organiser account, cutout.ts.

## First step: inventory (before building)
Write `INVENTORY.md` (in your handover folder) listing every field, state and option of the photo block, from the admin app (if it has one for person photos), the current `AvatarUpload` and its five callers, and the public page. Cite file:line, mark GAPs. End with a coverage count (states covered / states listed) in the handover.

## Spec (read before writing)
`docs/design/face-photo-s2-spec.md` on branch `brief/face-photo-s2` (`git show origin/brief/face-photo-s2:docs/design/face-photo-s2-spec.md`): measured boxes, sizes, colours and text of every mockup case for this slice. Page chrome, headings, fields and Save buttons in it belong to callers: match only the photo block. Where it disagrees with this brief, the spec wins.
