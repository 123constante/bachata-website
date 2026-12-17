Sign-up poster walk fixes G4: PR 3459 round 3 findings

Brief-version: 2
Branch: claude/signup-poster-walk-g
Size: 4 files, ~30 lines
Model: sonnet (look only)
Design: frozen mockup, spec files `docs/design/signup-poster/spec/{Offline,Photo-not-saved}.json` on branch brief/signup-poster (`git fetch origin brief/signup-poster`, `git show`; never `gh api`)

## Rules
Only the poster sign-up path changes (`signup` in PhotoScreen, `[data-look="poster"]` in CSS). Flag OFF and the not-signup path stay exactly as today. Continue on the PR branch, first `git merge origin/main`. Findings doc: branch claude/review-3459-r3, docs/review/3459-r3.md.

Inventory first: before building, write INVENTORY.md listing every poster field, state and option you touch (file:line cited), end with a coverage count, put that count in the PR body, keep the file out of the PR.

## What main lacks
- extends: the poster photo preview layout -- grep: photo-signup

## What to build
1. PhotoScreen preview, signup only (near PhotoScreen.tsx:653-660): "This is how people will see you." renders directly under the "Your photo" title and ABOVE the photo circle, the same slot as the offline line, so nothing jumps between online and offline.
2. The offline line needs `line-height: normal` (posterPhoto.css near 147-153). Merge the two `.photo-signup-offline` rules into one and fix the dangling comment.
3. Add a test for the RolesCardV3 `plain` branch.

## Measure in a browser
Render the preview screen (online and offline) at 390x844 in a real browser if you can (Playwright chromium, fake data, stubbed network). Compare y, height, font size, colour and margin of title, line, circle and button with the two spec files. Fix differences in these files. Put a small table (spec vs built) in the PR body. If a browser cannot run here, say exactly what failed.

## Files
1. src/modules/dancer-app/screens/photo/PhotoScreen.tsx
2. src/modules/dancer-app/screens/photo/posterPhoto.css
3. src/modules/dancer-app/screens/photo/__tests__/PhotoScreen.test.tsx
4. src/modules/dancer-app/screens/onboarding/__tests__/posterWalkG.test.tsx

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip, `npm run check:dancer-area-isolation`, every other CI step that applies. One early checkpoint push ([skip preview]) then the final push. If something needs another file, say which and why and stop.
