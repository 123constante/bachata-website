# REVIEW: website PR #2664 r1 (Gig Poster live fix C: Edit profile + Your photo in the poster paper look)

Repo 123constante/bachata-website. Review branch `claude/review-2664-r1` from origin/main. Docs only: write `docs/review/2664-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Design: approved round-2 poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw . The look is LIVE (VITE_ENABLE_GIG_POSTER on in prod); this is a fix-forward PR. Live bug it fixes: /app/me/edit and /app/me/photo were unreadable inside the poster shell (same class as fix B, website#2662, merged: copy its patterns).

## What to review
`git fetch origin claude/gig-poster-fix-edit-photo && git diff origin/main...FETCH_HEAD` (5 files: screens/edit/EditScreen.tsx, screens/edit/posterEdit.css, screens/edit/__tests__/posterEditPhoto.test.tsx, screens/photo/PhotoScreen.tsx, screens/photo/posterPhoto.css). Put the PR head sha in the doc as `head <sha>` (expected 794ba7a).

Depth: DEEP on saves, QUICK on look. These screens SAVE (profile fields, photo upload). Check:
1. SAVES UNTOUCHED: the TSX diff only adds class names / wrappers. No change to any handler, form state, submit, upload, validation, disabled logic, navigation or query call. Typed input is never lost. Any non-class change in TSX = BLOCK unless proven inert.
2. Flag off renders exactly as before (classes only active under the poster selector); a DOM-equality style test for flag off is expected, as in #2662.
3. Every text, input, placeholder, label, error line, helper, button (enabled AND disabled), file picker, crop/preview area and success/error state on both screens has readable contrast (>= 4.5:1 text) on the poster papers (`--b-ink`, `--b-mute`, `--b-stub`, `--b-bg` from theme/gigPoster.css). Inputs must look like inputs (visible border/focus ring).
4. CSS scoped under `.dancer-app[data-look="poster"]` only; no `prefers-color-scheme`; selectors do not leak to other screens.
5. Tests bite (`npx vitest run src/modules/dancer-app/screens/edit src/modules/dancer-app/screens/photo`); try one mutation (drop a class from JSX) and say if a test goes red.
6. `npx tsc --noEmit -p .` clean on the PR head; `npm run check:mojibake` clean (no raw non-ASCII punctuation in JSX).

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`. Add `## Not verified` at the end.
