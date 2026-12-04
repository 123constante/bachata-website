# Handover: dancer-fix-edit-save (brief 6, F10 + F13)

Branch `dancer-fix-edit-save`. Switch: `VITE_ENABLE_DANCER_EDIT_FINISH=true` (`src/lib/dancerEditFinishFlag.ts`). Off by default; off = unchanged.

## Done
- **Sticky Save bar** (EditScreen + `screens/edit/saveBar.ts`): while the form has changes, "Save changes" sticks above the tabs (68px; cap 72px), sits above the keyboard via `useKeyboardInset`, and hides while the keyboard is up and the bar would cover the focused field. The keyboard only counts while an editable field has focus and the page is not pinch-zoomed. Placement is re-read on focus, input, any scroll and visualViewport changes. Untouched = in place, disabled, with its reason, as before.
- **Languages** (LanguagePicker): only the chosen chips until the dancer types in "Search languages"; rows (44px, in px) appear only while searching. With nothing chosen, it says "No languages yet. Type a language above to add it."
- **Access fixes** (switch on): inactive poster tab words `--b-dim` changed to `--b-mute` (2.5:1 to 5.9:1, gigPoster.css); "Select nationality..." placeholder changed to `--b-mute` (1.9:1 before, posterEdit.css); the dancer account pill drops `aria-label="Your account"`, so its name is its visible "Account" (label-in-name).
- Tests: `screens/edit/__tests__/editFinish.test.tsx` (20): switch on/off x bar/untouched/offline save; languages chips-first; the cover rule table; the hook's keyboard/pinch-zoom table.

## Left / next
- **PR not opened by this worker**: the run's rules forbid `gh api` and `gh pr` is refused here. Open it from https://github.com/123constante/bachata-website/pull/new/dancer-fix-edit-save with the body below.
- Preview URL: needs owner (api.vercel.com is unreachable from the sandbox, even with VERCEL_TOKEN).
- The brief's **button-name** finding did not show up in axe (3 shapes x flag sets, before and after). Re-check it with the inspector on the preview.
- Out of scope, seen in passing: `/app/me` (poster) has 2 contrast findings (`me-strength-pct`, the main button). Not touched.
- File count: 7 source files, over the brief's 5. The extras are the flag in `src/lib` (the review asked for it outside the dancer screen, because the shared ProfileSwitcher reads it), `saveBar.ts` (the review asked for it out of the component file) and ProfileSwitcher.tsx (where the label finding lives).

## PR body
Ready to paste (passes check-pr-real-data-verified and check-pr-phone-qa):

```markdown
Brief 6 (F10 P2, F13 P2): Edit my profile is easier to finish, and passes the access checks. Behind `VITE_ENABLE_DANCER_EDIT_FINISH` (off).

- Sticky "Save changes" bar while the form has changes: 68px, above the tabs, above the keyboard (`useKeyboardInset`), and it hides while it would cover the focused field.
- Languages: chosen chips only, rows (44px) appear only after typing in "Search languages".
- Contrast: inactive poster tab words and the nationality placeholder now use `--b-mute`. Label-in-name: the dancer account pill's name is its visible word.
- Switch off: unchanged. Re-scanned on the same three shapes, the findings match main.

Preview: needs owner (Vercel API is unreachable from the worker sandbox).

## Verified on real data
- Shapes surveyed: prod `dancer_profiles` (read-only counts): 253 profiles; 220 with no languages (119 null, 101 empty), 13 with 1, 15 with 2, 4 with 3, 1 with 4; 213 with no nationality (placeholder shown). Covered by fixtures emptyStub (none), fourFieldComplete, completeAllExtras (3 languages) and teacherWithWhatsapp.
- Checks run: vitest on screens/edit + account/profiles + dancer shell/chrome/me-edit (31 files, 586 tests) plus the new editFinish.test.tsx (20); axe (@axe-core/playwright) on /app/me/edit x 3 shapes, switch on = 0 findings, switch off = same as main; tests/e2e/dancer-app/me-edit.spec.ts green with the switch off; tsc -p tsconfig.app.json shows 0 errors in branch files; check:mojibake clean.
- NOT verified: the brief's button-name finding, which axe never reported (before or after); keyboard behaviour on a real phone (unit-tested with a fake visualViewport only); CI on the PR; the Vercel preview.
## Phone QA
- Sizes checked: 390x844 (Playwright chromium, poster look, switch on and off)
- Walked: /app/me/edit for emptyStub and completeAllExtras: untouched (Save disabled with its reason, bar not sticky), a typed change (bar 68px flush above the tabs), languages search "port" (44px rows), tick Portuguese, clear the search (list closes, name kept), offline save (error shown, every value kept), save (one request, changed keys only), leave with unsaved edits (Discard sheet), /app/me after the save.
- Not verified: a real iOS/Android keyboard; /app/page after the save; the nationality and city pickers opened.
```
