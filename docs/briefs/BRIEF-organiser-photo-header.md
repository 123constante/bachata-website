# BRIEF: organiser page photo header (Linktree style), mobile hero only

Size: 4 files, about 350 lines.
Branch: `claude/organiser-photo-header`. One PR, max 5 files, 400 lines. Switch `organiserPhotoHeader` (env `VITE_ENABLE_ORGANISER_PHOTO_HEADER`, add to `src/lib/featureFlags.ts` next to `organiserDraftV2`). OFF at merge; OFF must render byte-identical to main.
Owner click 2026-12-11: "Build this: Keep" after /critique. Mockup FROZEN: https://claude.ai/artifact/MpPzydQo1DamikoNxQd4AC (v4).

## Build from the spec, never from a description
`docs/design/organiser-header/` holds, for every mockup case, `<case>.md` (every element: text, box, font, colour, radius, padding). `mockup-source.html.md` is the mockup's own CSS and JS (logo images replaced by `data:IMG`). Cases: square-logo, strength-flow, salsateca, la-fabrica, sensual-uk, bachazouk-uk, no-logo, manager-pencils, manager-long-name-plus-badges, visitor-long-name-wide-logo, no-logo-manager, scrolled. Take sizes, colours and text from these files. If the spec and this brief disagree, the spec wins; say so in the PR.

## Scope
Only the MOBILE hero of the public organiser page: `src/pages/OrganiserProfile.tsx`, the `{(isMobile !== false) && <div ...>}` block (about L1049-1085). Desktop block, not-found and error screens, and everything below the hero stay untouched. Teacher, DJ and dancer pages stay untouched. Look-only: no data, no money, no saves.

## Do-not-start check
`src/pages/OrganiserProfile.tsx` still has the comment "No top-right Edit profile button (owner decision, 2026-10-12)" and the mobile block with `AvatarCircle` and `eip?.slot('photo')`. If not, STOP and say so.

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every element of the current mobile hero and where each case in the spec draws it. Cover `AvatarCircle`, `eip?.slot('photo'|'meta'|'name'|'about'|'about-empty')`, `FullProfileMark`, `ManagedBadge`, `heroShown` and `heroMore`, `nameRef`, the EQ bars above the hero (`organiserHeroEq`), the wave svg, `useAverageColor`. Paste the table in the PR body under `## Inventory`. End with `coverage: covered N of M, GAP K`.

## What to build
New component file (for example `src/pages/OrganiserHeroM.tsx`), used only when `flags.organiserPhotoHeader` is on and `isMobile !== false`; otherwise the current block renders unchanged.
- Picture: full width 390 square, from `avatar_url` via `optimizedImageUrl` at about 780px width (look at `src/lib/imageCdn.ts`). Pick the mode from the loaded image ratio, default to the whole-logo layout until loaded (no layout jump): ratio 0.85-1.2 fills (`object-fit: cover`); wide or small sits whole (`contain`) over a blurred darkened copy of the same image. No logo or a failed image: gold initials on the gradient ground, same height, no hole.
- Fade to near-black at the bottom. The name, meta line, chips and bio overlap the lower part of the picture (spec gives the boxes).
- Scroll: picture moves at half speed and fades out by about 420px of window scroll. Compute from the CURRENT scroll position on mount and on every scroll (requestAnimationFrame, passive listener) so Back/forward scroll restore shows the right state. Static under `prefers-reduced-motion`. No `position: fixed`: the page wrapper can leave `filter: blur(0px)` behind (`src/components/PageTransition.tsx:17`, `src/modules/organiser/edit-in-place/layers.tsx:5`), which re-anchors fixed children. Use relative plus transform.
- Reserve the hero height with `aspect-ratio` or a fixed height so nothing shifts when the image loads.
- Marks: `FullProfileMark` and `ManagedBadge` keep their current conditions and words ("Full profile", "✓ Managed"), shown as chips under the meta line (spec).
- Long name (70+ characters): wraps, balanced, no overflow (spec case manager-long-name-plus-badges). Long bio: 3 lines then "more" (existing `heroMore` behaviour), No bio: no empty gap.
- Remove from the new hero: the EQ bars and the wave svg. NO Back or Share chips. The stats strip below stays as is.
- Owner/manager pencils (`eip`): the photo pencil must be a sibling of the moving or fading picture layer, NOT inside it, so it never fades or loses taps. Overlay text gets a higher z-index than the picture. 44px taps. Pencils absent for visitors. Fixed sheets stay above everything.
- Copy stays unchanged. Use HTML entities in JSX, never raw Unicode punctuation.

## Failure list (test each, name each test in the PR body)
Switch OFF = main output (snapshot compare); square, wide (131x73), wide (1566x305), tall-ish and no logo; broken image URL; very long name; very long bio and no bio; Managed only, Full profile only, both; owner view shows four pencils and each is tappable at scroll 0 and mid-scroll; visitor view shows none; reduced-motion = no transform and full opacity; scroll restored to 600 on mount gives the faded state with no jump; desktop branch unchanged.

## Files
The flag line in `featureFlags.ts`, the new hero component, the small hook-up in `OrganiserProfile.tsx`, one matrix test. More than 5 files or 400 lines: STOP and say so in the first line of the PR body.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npm run test:unit` green for touched areas; `npm run check:mojibake` clean; every CI job that applies run locally. Verified on real data: survey the real avatar shapes (counts only, read-only SELECT; 6 sizes already known: 1409 square, 1566x305, 131x73, 498x303, 278x247, 350x124; 51 of 54 organisers have a logo). PR body filled in place: `## Verified`, `## Not verified`, `## Inventory`, `## Verified on real data`, `## Phone QA` (390x844 against each case spec (the reference pictures stay with the owner side; the checker compares them after your PR); say plainly what you could not walk). No "TO FILL". Switch stays OFF.
