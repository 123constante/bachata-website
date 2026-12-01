Branch: claude/gig-poster-fix-share-topbar
Size: 3 files, 40 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster live fix A, review round 1 fixes (PR #2661)

PR #2661 is open on this branch (Home "Share my page" opens the share sheet; top bar calendar icon). Independent review PASS with one risk and three nits. Fix them on THIS branch (check it out, pull, commit on top; never force-push). The look is LIVE for everyone, so keep the change small.
Design: approved round-2 poster design https://claude.ai/artifact/ALPpq3FdfgEAjBMYwPLCLw ; spec `git show origin/brief/gig-poster-s5-me:docs/design/gig-poster-part1b.md` (plain Home rows). Rows must look exactly as they do now.

## Files
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`
- `src/modules/dancer-app/screens/home/poster/posterHomePlain.css`
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`

## Fix
1. RISK, double tap: a second tap while the share sheet is open calls `navigator.share` again, gets InvalidStateError, falls through to copy and shows "Link copied" behind the sheet. Add an in-flight `useRef<boolean>`; ignore taps while a share is pending; clear it in `finally`. Test: two quick clicks with a never-resolving `navigator.share` call `shareOrCopy`/`navigator.share` once.
2. NIT, invalid HTML: inside the share `<button>`, use `<span className="k">` (and the `<small>` inside it) instead of `<div className="k">`. Add `display:block` for `.pp button.row .k` in posterHomePlain.css only if needed so it looks the same as the link rows (`.k` already has `flex:1`).
3. NIT, inset: `.shared-note` and `.shared-field` in posterHomePlain.css: margin `6px 0 0` and the field `width:100%` (`.plans` already has 16px side padding).
4. NIT, test: the cancel test must wait for the share promise to settle (`await waitFor(...)` or `await act(async () => {})`), not one `await Promise.resolve()`.
5. Update the PR #2661 body: add a "Review r1 fixes" line. No new PR. Add NO file under docs/.

## Do not touch
DancerAppShell.tsx, gigPoster.css, HomeScreen.tsx, optionsModel.ts, pageModel.ts, page/*, me/*, nights/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
`npx vitest run src/modules/dancer-app/screens/home/poster src/modules/dancer-app/shell` green (paste in PR body); `npm run typecheck` no error in listed files; `npm run check:mojibake` clean; pushed to claude/gig-poster-fix-share-topbar; last commit subject carries `[worker-done <ticket>]`.
