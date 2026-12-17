Sign-up poster walk fixes F: photo crop spacing and zoom confirm

Brief-version: 2
Branch: claude/signup-poster-walk-f
Size: 4 files, ~100 lines
Model: sonnet (look only)
Design: frozen mockup, spec files `docs/design/signup-poster/spec/<Case>.json` + `journey.html.md` on branch brief/signup-poster (`git fetch origin brief/signup-poster`, `git show`; never `gh api`)

## Rules
Only the poster sign-up path (flags.dancerSignupPoster) changes. Flag OFF, and screens already live in prod (gig poster, neon, edit profile), stay exactly as today. Found by a live walk at 390x844. Inventory first: write INVENTORY.md (every poster state you touch, with file:line), report the coverage count in the PR body, do not commit it.

## What main lacks
- extends: the poster photo step -- grep: photo-signup

## What to build
1. Crop screen (case Crop-photo) against the spec: paragraph line-height normal, Next pinned at the bottom (still not pinned after the last fix), gap between slider and button, "Choose a different photo" aligned as the spec (centred vs left today).
2. "We zoomed in on your face" confirm (`ZoomConfirm.tsx`) shows the old dark style with grey buttons inside the poster sign-up: give it the poster colours and buttons, only when opened from the poster sign-up. Same words, same behaviour.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. src/modules/dancer-app/screens/photo/PhotoScreen.tsx
2. src/modules/dancer-app/screens/photo/posterPhoto.css
3. src/components/profile/ZoomConfirm.tsx
4. src/modules/dancer-app/screens/photo/__tests__/PhotoScreen.test.tsx

## Checks
Unit tests, `npm run typecheck`, `npm run lint` (no raw Unicode punctuation), knip, perf budgets, every other CI step that applies. One EARLY checkpoint push ([skip preview]) then the final push. If something cannot match the spec or needs another file, say which and why on this issue and stop.
