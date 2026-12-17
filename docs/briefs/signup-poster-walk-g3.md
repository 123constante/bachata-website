Sign-up poster walk fixes G3: review BLOCK r2 on PR 3459

Brief-version: 2
Branch: claude/signup-poster-walk-g
Size: 5 files, ~60 lines
Model: sonnet (look only)
Design: frozen mockup, spec files `docs/design/signup-poster/spec/<Case>.json` + `journey.html.md` on branch brief/signup-poster (`git fetch origin brief/signup-poster`, `git show`; never `gh api`)

## Rules
Only the poster sign-up path (flags.dancerSignupPoster) changes. Flag OFF stays exactly as today. This is the second fix round for PR 3459: continue on its branch, first `git merge origin/main`. Review doc: branch claude/review-3459-r2, docs/review/3459-r2.md.

Inventory first: before building, write INVENTORY.md listing every poster field, state and option you touch (public sign-up page and current Website, file:line cited, GAPs listed), end with a coverage count, put that count in the PR body, do not commit the file.

## What main lacks
- extends: the poster photo screen offline state -- grep: photo-signup

## What to build
1. posterPhoto.css (near line 81): the crop hint "Drag to position..." (PhotoScreen.tsx:563) and the preview line "This is how people will see you." (PhotoScreen.tsx:651) must be 16px rgb(107,100,91), margin 0 0 18px again (specs Crop-photo, Photo-not-saved). The failure line, face refusal text and offline line must NOT pick up this rule. Poster path only.
2. Offline case (spec Offline.json), signup preview only: when offline, the offline line sits directly under the "Your photo" title, IN PLACE OF "This is how people will see you.", above the photo circle (16px rgb(107,100,91), margin 0 0 18px), and there is no "Take another" button. Disabled "Use this photo" stays as is. Back online restores the normal state. The picked photo is never lost. The not-signup path stays unchanged.
3. RolesCardV3 (stepsV3.tsx near lines 75-77) receives `plain` but ignores it: a roles validation error must not show "Message us on WhatsApp" or "Try again" when `plain` is set.
4. Remove the repeated disabled colours near posterPhoto.css:149 (already set near lines 128-130).
5. Delete docs/handover/signup-poster-walk-g2.md from the branch. Commit no handover file; put handover notes in the PR body.

## Files
Only these plus their tests (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. src/modules/dancer-app/screens/photo/PhotoScreen.tsx
2. src/modules/dancer-app/screens/photo/posterPhoto.css
3. src/modules/dancer-app/screens/onboarding/stepsV3.tsx
4. src/modules/dancer-app/screens/photo/__tests__/PhotoScreen.test.tsx
5. docs/handover/signup-poster-walk-g2.md (delete)

## Checks
Unit tests, `npm run typecheck`, `npm run lint` (no raw Unicode punctuation), knip, `npm run check:dancer-area-isolation`, every other CI step that applies. One EARLY checkpoint push ([skip preview]) then the final push. If something cannot match the spec or needs another file, say which and why on this issue and stop.
