# REVIEW: website PR #2664 r3 (delta) Gig Poster live fix C: Edit profile + Your photo

Repo 123constante/bachata-website. Review branch `claude/review-2664-r3` from origin/main. Docs only: write `docs/review/2664-r3.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, 80 lines (the review doc).

Design: approved poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw ; tokens in `src/modules/dancer-app/theme/gigPoster.css`.

r2 review (BLOCK, section 3): `git fetch origin claude/review-2664-r2 && git show FETCH_HEAD:docs/review/2664-r2.md`. Delta to review: `git fetch origin claude/gig-poster-fix-edit-photo && git diff 4b08d20 FETCH_HEAD` (expected: posterEdit.css + posterEditPhoto.test.tsx only). Put `head <sha>` in the doc (expected c6e0d60).

Depth: QUICK (CSS + tests only; any TSX change = BLOCK).
1. r2 block closed: inside `[data-testid="edit-whatsapp"]` on poster paper, compute WCAG ratio (>= 4.5) for: `phone-feedback` (warn + error), `phone-legacy` text / p / `phone-legacy-change`, legacy hint span, listbox row dial code, listbox "No results" li. Selectors must match the real DOM in `src/components/forms/PhoneInput.tsx` (app tone) and win over its Tailwind classes by specificity/order.
2. Nit: country menu wrapper (listbox parent) is paper now; check it.
3. Scope: every new selector under `.dancer-app[data-look="poster"]`; no prefers-color-scheme. Tests: `npx vitest run src/modules/dancer-app/screens/edit src/modules/dancer-app/screens/photo` green; one mutation (set the `phone-feedback` colour back to `var(--danger)`) goes red, then revert.
4. `npx tsc --noEmit -p .` and `npm run check:mojibake` clean.
5. Gap check: any other text in the Edit profile / Your photo poster screens still on a dark Ember token on paper? Name it with selector; BLOCK only if a dancer sees it on a normal path.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`. `## Not verified` at the end.
