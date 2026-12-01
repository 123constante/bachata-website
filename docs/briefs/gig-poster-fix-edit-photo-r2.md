# BUILD r2: website PR #2664 fix round 2 (Gig Poster live fix C: Edit profile + Your photo)

Repo 123constante/bachata-website. Work ON the existing branch `claude/gig-poster-fix-edit-photo` (PR #2664, head 4b08d20). Push new commits to it; never force-push, never open a new PR, never merge. Never run `gh api` (read briefs with `git fetch origin <branch> && git show FETCH_HEAD:<path>`).

Size: 2 files, 80 lines. LOOK ONLY: CSS + tests. Do NOT change any TSX, handler, state, submit, validation or navigation. Do NOT edit `src/components/forms/PhoneInput.tsx` or any shared component. Design: approved poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw ; tokens in `src/modules/dancer-app/theme/gigPoster.css`. Every rule scoped under `.dancer-app[data-look="poster"]`; no `prefers-color-scheme`.

## Review block to close (file 2664-r2.md in the review folder on branch claude/review-2664-r2, section 3)
Inside the poster, Ember tokens are still dark-theme values, so these PhoneInput lines inside `[data-testid="edit-whatsapp"]` are unreadable on paper:
- `[data-testid="phone-feedback"]` error (`--danger`, 2.45:1) and warn (`--warn-fg`, 2.00:1)
- `[data-testid="phone-legacy"]` block text, its `p`, and `[data-testid="phone-legacy-change"]` (`--fg`, 1.08:1); hint span `phone-legacy p span` (`--mut`, 2.27:1)
- country listbox row dial code `[role="listbox"] button > span:last-child` and "No results" `[role="listbox"] li` (`--mut`, 2.27:1)

Use the reviewer's exact CSS in section 3 of that file as the starting point (append to `src/modules/dancer-app/screens/edit/posterEdit.css`): feedback to `--b-red-text` weight 600; legacy text/change to `--b-ink`; legacy box 2px ink border radius 4px; hint + dial code + No results to `--b-mute`. Keep the rule order the reviewer gives (listbox `li` after the row rule). Read PhoneInput.tsx first to confirm each testid/selector exists; adjust if not.

Nit (do it, same file): the country menu wrapper (the listbox's parent, `bg-[var(--card)]` dark) gets `--b-stub` background + 2px `--b-ink` border + radius 4px.

## Tests (screens/edit/__tests__/posterEditPhoto.test.tsx)
- add `phone-feedback`, `phone-legacy` to the "has rules for %s" list.
- parse the CSS: `phone-feedback` rule colour is `--b-red-text`; legacy rule colour is `--b-ink`; listbox dial/No-results rule is `--b-mute`.
- contrast: `--b-mute` on `--b-stub` >= 4.5 (compute from gigPoster.css values).
- Run the new tests against the unfixed CSS first (must fail), then fix.

## Before push
`npx vitest run src/modules/dancer-app/screens/edit src/modules/dancer-app/screens/photo`, `npx tsc --noEmit -p .`, `npm run check:mojibake` all clean. Commit message ends `[worker-done <your ticket>]`. Report: files changed, test count, measured ratios.
