Sign-up poster walk fixes G2: review BLOCK on PR 3459

Brief-version: 2
Branch: claude/signup-poster-walk-g
Size: 5 files, ~150 lines
Model: sonnet (look only)
Design: frozen mockup, spec files `docs/design/signup-poster/spec/<Case>.json` + `journey.html.md` on branch brief/signup-poster (`git fetch origin brief/signup-poster`, `git show`; never `gh api`)

## Rules
Only the poster sign-up path (flags.dancerSignupPoster) changes. Flag OFF stays exactly as today. This is the fix round for PR 3459: continue on its branch, first `git merge origin/main` (it has the walk F changes to the photo screen and posterPhoto.css). Review doc: branch claude/review-3459-r1, docs/review/3459-r1.md.

Inventory first: before building, write INVENTORY.md listing every poster field, state and option you touch (public sign-up page and current Website, file:line cited, GAPs listed), end with a coverage count, put that count in the PR body, do not commit the file.

## What main lacks
- extends: the poster photo screen offline state -- grep: photo-signup

## What to build
1. Offline (spec case Offline, title "Your photo") belongs on the PhotoScreen preview, the same screen as Photo-not-saved, not on onboarding step 8. In the preview: when the browser is offline show the spec line and a disabled "Use this photo" button (background rgb(216,208,193), text rgb(107,100,91)); back online restores the normal state. Remove the step 8 offline code from PosterSteps. The picked photo is never lost.
2. Validation errors must not get the "Message us on WhatsApp" button or "Try again": bio too long, bio with a link, server validation codes (invalid_display_name, instagram_taken, and the others the save can return) and the bad link. Mark each error as validation or save failure where it is set (OnboardingV3), and add a test.
3. Crop and preview screens need the 18px side gap too (today 12px): a 6px side margin on .photo-signup in posterPhoto.css.
4. In posterPhoto.css the lead-paragraph `p` rule also hits the failure line and face-refusal text: target only the lead paragraph.
5. The posterWalkG test changes navigator.onLine: restore it after.

## Files
Only these plus their tests (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. src/modules/dancer-app/screens/photo/PhotoScreen.tsx
2. src/modules/dancer-app/screens/photo/posterPhoto.css
3. src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
4. src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
5. src/modules/dancer-app/screens/onboarding/__tests__/posterWalkG.test.tsx

## Checks
Unit tests, `npm run typecheck`, `npm run lint` (no raw Unicode punctuation), knip, `npm run check:dancer-area-isolation`, every other CI step that applies. One EARLY checkpoint push ([skip preview]) then the final push. If something cannot match the spec or needs another file, say which and why on this issue and stop.
