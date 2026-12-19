# BRIEF: independent review of Website PR #3499 (remove going photo switch)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/review-3499-r1 from main
Lane: normal, Fable. Read-only review; output is one doc.
Design: none (review)
Size: 1 file, 80 lines

## What main lacks
- adds: review doc for PR #3499 -- grep: docs/review/3499-r1.md

## Files
docs/review/3499-r1.md

## What to build
Review PR #3499 (branch claude/going-photo-switch-removal, head 80b380bbd6e7bed1b803878d0e188ad17e8f3791) against main. Intent: owner dropped the "Show my photo when I'm going" switch (admin#3619 already shows photo for every public profile); Website stops sending show_going_photo. Check with proof from code or a run command: (1) no remaining reader/writer of the removed switch in src (grep show_going_photo, GoingPhotoSwitch, photoSwitch); (2) Save delta never contains show_going_photo, other fields still save; (3) EditScreen still compiles and renders with no empty gap (Suspense import still used); (4) Privacy.tsx reworded sentence is true and plain (first name plus photo if profile public); say whether PRIVACY_VERSION should bump; (5) tests not weakened; run npx tsc --noEmit and the touched vitest files. Verdict: PASS / PASS WITH NITS / BLOCK with proof. One-line headings. Stop after the push; do not merge or approve.

## Done
docs/review/3499-r1.md pushed on claude/review-3499-r1.
