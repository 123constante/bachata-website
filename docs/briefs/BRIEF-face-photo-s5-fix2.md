# BRIEF face-photo s5 fix 2: keep the dancer PR inside the dancer module

Size: 2 files, 10 lines. Branch: `claude/face-photo-s5` (existing, PR #3127). No new PR.

CI job `dancer-area-isolation` fails: `src/components/profile/FacePhotoParts.tsx` is outside `src/modules/dancer-app/`.

1. Restore that file exactly as origin/main (`git checkout origin/main -- src/components/profile/FacePhotoParts.tsx`).
2. In `PhotoScreen.tsx` render `<FaceRule />` (no `compact` prop).
3. In `posterPhoto.css` add a rule scoped to `.dancer-app[data-look="poster"] .photo-poster [data-testid="face-rule"]`: font-size 14px and line-height 19.6px, both `!important` (the shared component sets them inline).

Do not edit the guard script or its lists. Run `npm run check:dancer-area-isolation` (exit 0), vitest for the photo folder and `tsc`. Update the handover line that mentions the `compact` prop.

## Design
Unchanged mockup: spec `docs/design/face-photo-s5-spec.md` (rule line 14px/19.6px).
