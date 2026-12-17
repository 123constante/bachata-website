Sign-up poster walk fixes G5: PR 3459 round 4 finding

Brief-version: 2
Branch: claude/signup-poster-walk-g
Size: 2 files, ~25 lines
Model: sonnet
Design: frozen mockup, no visual change beyond putting the non-signup path back

## Rules
Flag OFF and the not-signup path must be exactly as on main. Continue on the PR branch, first `git merge origin/main`. Findings doc: branch claude/review-3459-r4, docs/review/3459-r4.md.

Inventory first: write INVENTORY.md listing the preview states you touch (file:line), end with a coverage count, put that count in the PR body, keep the file out of the PR.

## What main lacks
- extends: the poster photo preview order -- grep: photo-signup

## What to build
1. PhotoScreen.tsx preview (near lines 653-660): "This is how people will see you." goes above the photo ONLY when `signup`; otherwise below the photo exactly as on main (compare with `git show origin/main:src/modules/dancer-app/screens/photo/PhotoScreen.tsx`). Also confirm with `git diff origin/main` that no other markup on the not-signup path changed in this PR.
2. Add tests for the order: signup (line before photo) and not-signup (line after photo).

## Files
1. src/modules/dancer-app/screens/photo/PhotoScreen.tsx
2. src/modules/dancer-app/screens/photo/__tests__/PhotoScreen.test.tsx

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, knip. Fill the PR body "Verified on real data" and "Phone QA" sections (no TO FILL left).
