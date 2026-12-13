# BRIEF face-photo tidy C: one helper for "link held while the photo is busy"

Size: 4 files, 60 lines. New branch from origin/main. Cleanup only: behaviour must NOT change.

## What main lacks
`git grep -n "{...holdProps(photoBusy)}" origin/main -- src/pages/FinishProfile.tsx` returns nothing.

## Files
- `src/modules/areas/shared/LineupList.tsx` (has `holdProps` at about line 42)
- `src/modules/organiser/claim-link/AboutYouScreen.tsx` (about line 95)
- `src/modules/organiser/self-signup/SelfSignupPage.tsx` (about line 95)
- `src/pages/FinishProfile.tsx` (about line 302)

## Do
The three screens hand-write `aria-disabled={photoBusy || undefined}` plus `onClick={(e) => { if (photoBusy) e.preventDefault(); }}`. Use one shared helper instead: move `holdProps` to a small shared place that does not pull LineupList's code into these three pages (chunk budgets), and use it in all four files. These three links must NOT gain `tabIndex={-1}`: keep the rendered attributes exactly as today, and LineupList's too. A new tiny helper file is allowed (it counts as a fifth file).

## Done when
Existing tests for these screens pass, `npx tsc --noEmit` is clean, `npm run lint` chain passes. PR body from the template, with "## Verified" and "## Not verified".
