# Brief W7k (website): register VITE_ENABLE_VENUE_ADD in featureFlags.ts (release tooling)

Repo 123constante/bachata-website. New branch from main: `feat/venue-add-flag-register`. Switch stays OFF; no behaviour change.

Size: 2 files, 30 lines (`src/lib/featureFlags.ts`, new `src/lib/__tests__/featureFlags.venueAdd.test.ts`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Why: the owner-preview release step (risky release = owner account first) finds a flag by its property in `src/lib/featureFlags.ts` and proves `<key>:!0` is baked into the built JS. `VITE_ENABLE_VENUE_ADD` is read only in `src/lib/formatVenueAddress.ts:5` (`VENUE_ADD_ENABLED`), so the release step refuses it.

## Build
1. In `src/lib/featureFlags.ts`, add to the exported `flags` object, next to `venueDetail`: `venueAdd: import.meta.env.VITE_ENABLE_VENUE_ADD === 'true',` with a one-line comment: venue add (organiser one box + address format); the live check is `VENUE_ADD_ENABLED()` in `formatVenueAddress.ts`, which reads the same env var at call time so tests can stub it; this property is what release tooling looks for.
2. Do NOT change `formatVenueAddress.ts` or any caller (tests use `vi.stubEnv` at call time; a static object would break them).
3. New test: with no env set, `flags.venueAdd` is `false` (default off). Do not add the var to `.env.development` / `.env.production`.

## Rules
- PR body from the template with "Verified on real data" (no data path: say so) and honest "Not verified". Delete the Phone QA section (no UI path). Run locally `npm run test:unit`, `npm run lint`, typecheck, build; after build, grep `dist/assets/*.js` for `venueAdd:!1` and report the hit.
- Max 2 files. Touch no other file.
