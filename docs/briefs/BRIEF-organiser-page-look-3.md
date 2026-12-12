# BRIEF organiser page phone look 3: review and walk fixes

Size: 5 files, 40 lines.
Brief-version: 1
Branch: `claude/organiser-page-look` (PR #3067 is open for it; fetch and continue there). Update the PR body if needed, do not open a second PR; do not merge.
Spec: `docs/design/organiser-look/spec.md` on branch `brief/organiser-page-look`.
HTML entities in JSX; explicit px. Files over 2 KB: edit via scripts/safe-edit.py. Desktop (768px and wider) stays pixel-identical.

## What main lacks
- extends: the article class that switches the phone look on -- src/pages/OrganiserProfile.tsx

## Changes
1. `OrganiserProfile.tsx` (the `<article>` around line 954): set `className` from `flags.organiserPhotoHeader`, not from `photoHero`. `useIsMobile` is false on the server and first paint, so phones now get the old look and then jump. The loading skeleton already does it this way.
2. `organiserPhoneLook.css`, `org-photo-hero-name` rule: `margin-bottom: -6px` loses to the inline `margin: 0`, so the white city line sits 6px low. Add `!important`.
3. `organiserPhoneLook.css`, failed team block: remove the `padding-bottom: 20px` rule. Instead give `[data-testid='org-feed-error-team']` `margin-bottom: 20px !important` and its `.org-title` `margin: 16px 0 20px !important` (selector must beat `.org-look .org-title`). Both inside the phone media query.
4. `OrganiserHeroM.tsx`: delete the `heroMetaStyle` export if nothing imports it.

## Test
One vitest case: with the flag on and `useIsMobile` false, the article has class `org-look`; with the flag off it does not.

## Done
tsc 0 errors in touched files; `npm run test:unit -- src/pages src/modules/profile src/modules/organiser` green; lint links green; push. Last commit subject must end with the done marker from the ticket.
