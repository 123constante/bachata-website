Branch: claude/gig-poster-s9-home-strength
Size: 4 files, 60 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster -- poster Home shows the SAME profile % and next-step words as Me (P274)

Poster Home (flag VITE_ENABLE_GIG_POSTER, off) computes the profile % on the client with `profileProgress(...)` (onboarding formula), while Me shows the server's `profile.strength.pct`. Same profile: Home 83%, Me 90%. CLAUDE.md rule: one shared mapping for any fact shown on more than one screen. Fix: poster Home reads `profile.strength.pct` and the shared `nextStepLine(profile)` from `src/modules/dancer-app/api/nextStep.ts` (the line Me uses: "identical words on Home, Me and Onboarding"). Work on a NEW branch from `main`. NEVER run `gh api`.

## What main lacks
- `grep -n "profileProgress" src/modules/dancer-app/screens/home/poster/*.tsx` shows 2 call sites (PosterHome.tsx ~l.108, PosterHomePlain.tsx ~l.49). After the fix: zero.

## Files
- `src/modules/dancer-app/screens/home/poster/PosterHome.tsx`
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHome.test.tsx`
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterHomePlain.test.tsx`

## Change
1. Both components: replace the `profileProgress({...})` call with `const pct = profile.strength.pct;` and use `pct` wherever `progress.pct` was used. Drop now-unused imports (`profileProgress`, `NEXT_LABEL`, `linkPrefill` only if unused after).
2. PosterHomePlain.tsx slim nudge line (~l.183) `progress.next ? \`Next: ${NEXT_LABEL[progress.next]}.\` : '...'` becomes `{nextStepLine(profile)}` (import from `../../../api/nextStep` or the `@/modules/dancer-app/api/nextStep` alias, whichever the file already style-uses).
3. Keep every threshold the same (`pct >= 100` no nudge, `< 50` brand-new full nudge, etc.). No visual/CSS change. No other file.
4. Tests: test fixtures must carry a `strength` that matches the case name (e.g. the `FULL` profile has `strength.pct: 100, next_step: null, missing: []`; the "20%" profile has `strength.pct: 20`). Use `withDerived`/`fakeStrength` from `src/modules/dancer-app/api/fixtures.ts` if the fixtures are built from there. Add ONE table test per component: a profile whose client formula and server strength DISAGREE (e.g. `strength.pct: 90` with fields the onboarding formula would score lower) renders `90%` on Home -- equal to what Me's `me-strength-pct` would show. Run this new test against unfixed main first and say in the PR body that it failed there.
5. PR body from the template (no TO FILL), title `fix(dancer-app): poster Home shows server profile strength, same as Me (P274)`. Handover words in the PR body; add NO file under docs/.

## Do not touch
`homeOptionB.tsx` (old Home, retires when the flag goes on), onboarding/profileProgress.ts, Me screens, supabase/**, workflows, scripts/**, .env*.

## Done when
`grep -rn profileProgress src/modules/dancer-app/screens/home/poster` empty; `npx vitest run src/modules/dancer-app` green (paste counts); `npm run typecheck` no error in listed files; `npm run check:mojibake` clean; PR open from claude/gig-poster-s9-home-strength to main.
