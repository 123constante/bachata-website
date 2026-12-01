# BUILD r1: website PR #2664 fix round (Gig Poster live fix C: Edit profile + Your photo)

Repo 123constante/bachata-website. Work ON the existing branch `claude/gig-poster-fix-edit-photo` (PR #2664, head 794ba7a). Push new commits to it; never force-push, never open a new PR, never merge. Never run `gh api` (read briefs with `git fetch origin <branch> && git show FETCH_HEAD:<path>`).

Size: max 4 files, under 200 lines. LOOK ONLY: CSS + tests. Do NOT change any handler, state, submit, upload, validation, disabled logic or navigation. Do NOT edit shared components (`src/components/forms/PhoneInput.tsx`, `src/modules/organiser/ui`, `LanguagePicker.tsx` logic). If a hook is truly missing, a `data-testid` or className addition in `LanguagePicker.tsx` is allowed (no logic change).

Design: approved poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw . Tokens in `src/modules/dancer-app/theme/gigPoster.css` (`--b-ink`, `--b-mute`, `--b-stub`, `--b-bg`, `--b-red`, `--b-ok`). Every rule scoped under `.dancer-app[data-look="poster"]`; no `prefers-color-scheme`. Explicit px sizes.

## Fixes
1. REVIEW BLOCK (docs/review/2664-r1.md on branch claude/review-2664-r1): `--b-red` #e23a24 used as TEXT is 4.15:1 on stub, 3.61:1 on bg. Add a local text red (e.g. `--b-red-text: #b3261e`, recompute: must be >= 4.5:1 on BOTH `--b-stub` and `--b-bg`) and use it for every red TEXT in posterEdit.css and posterPhoto.css: `edit-save-error`, field errors `[data-testid^="error-"]`, `[role="alert"]`, `whatsapp-switch-reason`, hide-surname alert, "Change photo" link, `photo-refusal`, `photo-failure`, `photo-offline`, status-card alert text. Keep `--b-red` for borders/shadows/outlines. (posterMe.css / posterNights.css: out of scope.)
2. W1 Languages list (`[data-testid="languages-list"]`, LanguagePicker.tsx:37) renders as a dark CIRCLE with dark text on the live poster. Make it a paper box: border-radius 4px, 2px `--b-ink` border, background `--b-stub`; option labels `--b-ink`; sticky letter header `--b-mute` text on `--b-bg`; empty line `--b-mute`. Check the existing rule `.edit-poster-card [id="languages"] button` is not what makes it round/dark; fix whatever rule does.
3. W2 Language chips (`[data-testid="languages-chips"]`): chip + its remove X are grey on a dark round. Restyle ink on paper: chip bg `--b-bg`, 2px ink border, ink text, ink X, visible focus.
4. W3 WhatsApp (`[data-testid="edit-whatsapp"]`, PhoneInput from shared component, style via scoped CSS only): the valid-number line (e.g. "+44 7700 900123", class text-[var(--ok-fg)]) is pale green on cream: make it `--b-ok` or ink with >= 4.5:1. The country button (dark slate) and the number input: paper bg, 2px ink border, ink text. The country menu if it renders inside `.dancer-app` too. The On/Off switch `#show_whatsapp_publicly`: off = paper + ink border + ink text; on = ink bg + stub text.

## Tests (add to screens/edit/__tests__/posterEditPhoto.test.tsx)
- every red-text selector uses the text red token, not `--b-red` for `color:` (parse the CSS).
- contrast test: computed ratio of the text red, `--b-ok` on stub and bg >= 4.5.
- rules exist for languages-list, languages-chips, edit-whatsapp, and stay scoped (existing scope test covers it).
- flag-off DOM equality unchanged (existing).

## Before push
`npx vitest run src/modules/dancer-app/screens/edit src/modules/dancer-app/screens/photo`, `npx tsc --noEmit -p .`, `npm run check:mojibake` all clean. Commit message ends `[worker-done <your ticket>]`. Report: files changed, test count, the measured ratios.
