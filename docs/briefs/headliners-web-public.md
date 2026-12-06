# Festival headliners, Website slice 2 of 3: public block (mockup F)

Size: 3 files, 300 lines
Model: sonnet

Owner approved mockup F. This repo owns no migrations: write none. Never run `gh api`; read this brief with
`git fetch origin brief/headliners-web-public && git show FETCH_HEAD:docs/briefs/headliners-web-public.md`.

## Files
- new `src/components/festival/FestivalHeadliners.tsx` (or beside FestivalDetail's other parts)
- `src/pages/FestivalDetail.tsx` (LINEUP section, search `{/* LINEUP */}`, about line 3106)
- one new vitest file

## Behaviour
- `flags.festivalHeadliners` on AND `festivalDetail.headliners.length > 0`: render the new block INSTEAD of today's
  LINEUP section. Otherwise today's section stays byte-for-byte (flag off or none picked).
- While the detail is still loading do not flash the fallback then swap.
- Show all headliners (database caps at 6). Saved order. No "Show all" button. Not deduped.
- Heading as today's section: reuse `.nl-head`, `.nl-title` "Headliners", `.neon-rule`, `.nl-count` "N Acts"/"1 Act".
- Tap an avatar: bottom sheet with photo, full name, style, flag, and a "View profile" link to `headliner.href`
  (already built per role; performer is `/dancers/<id>`). Tapping View profile calls `emitProfileView` with context
  `festival-lineup` (find the existing helper). Close by X, backdrop and Escape; focus returns to the avatar.
  Use the repo's existing sheet/dialog primitive if one fits; do not edit `ui/dialog.tsx`.
- Style line: same source as today (`teacherStyles[id]`, else `musicStyles[0]`, else "Lineup"). Flag: `NationalityFlag`.
- No photo: first letter. No name: "Artist". No href: sheet without the View profile button.
- HTML entities in JSX, no raw unicode punctuation.

## Design spec (exact values from the approved mockup; scope CSS under `.cinematic-festival`, px not rem)
```
grid: repeat(4,1fr); gap:14px 8px        one act: flex centred, that cell width:25%
cell: button, text-align:center; min-width:0; background:none; border:0; padding:0
avatar: width:100%; aspect-ratio:1; border-radius:50%; border:1.5px solid #ff9a3c; box-shadow:0 0 10px rgba(255,154,60,.3); margin-bottom:5px; overflow:hidden
no photo: background:#1c130c; Barlow Condensed 800 34px #ff9a3c
flag: bottom-right of avatar (right:-1px; bottom:-1px)
name: Barlow Condensed 700 14px uppercase; line-height:1.05; 2 lines max (-webkit-line-clamp:2); overflow-wrap:anywhere
style line: Space Mono 7.5px; letter-spacing:.1em; #ff9a3c; uppercase; margin-top:2px; one line, ellipsis
sheet: bottom; background:#17110c; border-top:1px solid #b3641c; border-radius:16px 16px 0 0; padding:14px 14px 16px; box-shadow:0 -10px 30px rgba(0,0,0,.7)
sheet top: flex gap 12px; avatar 72px; name 26px, 3 lines max; style 9px
View profile: block; margin-top:12px; padding:12px; border-radius:999px; background:#ff9a3c; color:#000; Space Mono 700 12px; letter-spacing:.1em
close x: right:12px; top:8px; color:#a99a8a; 22px (44px tap area)
```
If the page already loads a display or mono font, use the page's font tokens rather than adding a font request.

## Tests
Flag off = old section; flag on + none = old section; flag on + 1 (centred) and 6 render in order; sheet opens, View
profile href right and emits the view; no href = no button.
