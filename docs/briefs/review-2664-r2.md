# REVIEW: website PR #2664 r2 (delta) Gig Poster live fix C: Edit profile + Your photo

Repo 123constante/bachata-website. Review branch `claude/review-2664-r2` from origin/main. Docs only: write `docs/review/2664-r2.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, 100 lines (the review doc).

r1 review (BLOCK): `git fetch origin claude/review-2664-r1 && git show FETCH_HEAD:docs/review/2664-r1.md`. Delta to review: `git fetch origin claude/gig-poster-fix-edit-photo && git diff 794ba7a FETCH_HEAD` (CSS + tests only). Put `head <sha>` in the doc (expected 4b08d20).

Depth: QUICK on look (no TSX change expected; any TSX change = check it is class-only, else BLOCK).
1. r1 block closed: every red TEXT in posterEdit.css / posterPhoto.css uses `--b-red-text` (#b3261e); compute its ratio on `--b-stub` and `--b-bg` (theme/gigPoster.css) >= 4.5. Note: posterPhoto.css r1 listed `photo-refusal`, `photo-failure`, `photo-offline`, `[role="alert"] p` in the same rule group; confirm the whole group gets the text red, not only the last selector.
2. New rules match real DOM: languages list/chips (src/modules/dancer-app/screens/edit/LanguagePicker.tsx, src/modules/organiser/ui/Chip.tsx), WhatsApp (src/components/forms/PhoneInput.tsx app tone: country button aria-haspopup, input type=tel, listbox, `-ok` line). Contrast >= 4.5 for each text.
3. GAP CHECK: PhoneInput's WARN and ERROR feedback lines (`data-testid={feedbackTestId}`, classes text-[var(--warn-fg)] / text-[var(--danger)]) and the legacy block (`phone-legacy`) and the list search box / row dial text: are they readable on poster paper? If any is under 4.5:1, BLOCK with the exact selector fix.
4. Scope: every new selector under `.dancer-app[data-look="poster"]`; no prefers-color-scheme; tests: `npx vitest run src/modules/dancer-app/screens/edit src/modules/dancer-app/screens/photo` green; one mutation (swap one `--b-red-text` back to `--b-red`) goes red.
5. `npx tsc --noEmit -p .` and `npm run check:mojibake` clean.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`. `## Not verified` at the end.
