Branch: claude/gig-poster-s8-flag-home
Size: 2 files, 20 lines
Brief-version: 1
Model: haiku
Lane: normal

# WEBSITE: Gig Poster -- read VITE_ENABLE_GIG_POSTER in featureFlags.ts (no behaviour change)

Gig Poster part 1 + 1b are merged, flag OFF. Release tooling (`owner-day-preview.mjs`) only knows flags read in `src/lib/featureFlags.ts` (it proves `<key>:!0` is baked into the built JS). Today the env read lives in `src/modules/dancer-app/shell/gigPosterFlag.ts`, so the owner preview refuses. Move the ONE env read into the `flags` object; keep `GIG_POSTER_ENABLED` exported from gigPosterFlag.ts with the same name and value so no importer or test mock changes. Work on a NEW branch from `main`. NEVER run `gh api`.

## What main lacks
- `VITE_ENABLE_GIG_POSTER` in featureFlags.ts -- grep: `grep -n GIG_POSTER src/lib/featureFlags.ts` (none today)

## Files
- `src/lib/featureFlags.ts` (add ONE entry at the END of the `flags` object, before `} as const;`)
- `src/modules/dancer-app/shell/gigPosterFlag.ts`

## Change
1. featureFlags.ts, last entry of `flags`, with a 2-line comment in the style of its neighbours:
   `  // Gig Poster look for the dancer app (/app/*): poster top bar, torn bottom strip, poster Home/Nights/Me.`
   `  // OFF = the app exactly as today. Turn on with VITE_ENABLE_GIG_POSTER=true (Vercel env) -- no code change.`
   `  gigPoster:           import.meta.env.VITE_ENABLE_GIG_POSTER === 'true',`
   Exact shape `<key>: import.meta.env.VITE_ENABLE_GIG_POSTER === 'true'` on ONE line (the release script parses it).
2. gigPosterFlag.ts: `import { flags } from '@/lib/featureFlags';` and `export const GIG_POSTER_ENABLED: boolean = flags.gigPoster;`. Remove its own `import.meta.env` read so the env var is read in exactly one place. Update the file's top comment to say the switch is `flags.gigPoster` in src/lib/featureFlags.ts. Keep fonts code unchanged.
3. No test file changes are needed (mocks target gigPosterFlag). If any test fails, report it in the PR body; do not edit tests to pass.
4. PR body from the template (no TO FILL). Handover words in the PR body; add NO file under docs/.

## Do not touch
Any other file. supabase/**, workflows, scripts/**, .env*, vite.config.ts.

## Done when
`grep -rn "VITE_ENABLE_GIG_POSTER" src` shows exactly one code read (featureFlags.ts) plus comments; `npx vitest run src/modules/dancer-app src/lib` green (paste counts in PR body); `npm run typecheck` no error in listed files; `npm run check:mojibake` clean; PR open from claude/gig-poster-s8-flag-home to main.
