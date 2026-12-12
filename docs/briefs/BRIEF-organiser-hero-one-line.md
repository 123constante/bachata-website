# Organiser hero: show city and category once

Size: 3 files, 60 lines

Look-only, no feature switch. Owner clicked "Build this: Pro" after /critique (2026-12-12).

## Inventory first (before any code)
Write `INVENTORY.md` in the scratchpad (not committed): every place in `src/pages/OrganiserProfile.tsx` and `src/pages/OrganiserHeroM.tsx` that draws `metaLine`, the `hero-bio` line, or city/category in the header, with file:line, for three layouts (phone with photo header ON, phone with it OFF, desktop) and two viewers (visitor, owner edit view). End with `coverage: covered N of M, GAP K`. A GAP you cannot close: STOP and say so.

## What main lacks
- extends: organiser header lines shown once -- src/pages/OrganiserProfile.tsx

## Problem
With an empty bio, `heroBio()` returns "city . category" under the name (`fallback: true`) while the eyebrow above the name already shows "category . city". 42 of 52 live organisers. Production phones use the photo header (`VITE_ENABLE_ORGANISER_PHOTO_HEADER=true`, `OrganiserHeroM`).

## Fix (at the source, not per layout)
1. Visitor, empty bio (`hero.fallback`): NO eyebrow above the name. The line under the name stays. Make `metaLine` empty when `hero.fallback` (compute it after `hero`); that covers all three layouts.
2. Owner edit view (`eip`), `hero.fallback`: do not draw the fallback line under the name (city and category already show as chips via `eip.slot('meta')`). The about-empty prompt and every pencil stay.
3. Real bio: nothing changes.
4. Colours, fonts and sizes: unchanged. Removing a line must leave no empty gap in the photo header.

Do not touch `heroBio()` itself unless a test forces it, the lower section, SEO/meta text, or other role pages.

## Tests (new ones must fail on current main first)
Real shapes: city+category, city only, category only, neither; bio empty, short, over 150 chars; photo header ON and OFF; desktop (`hero-bio-desktop`); owner and visitor.
Assert: with an empty bio the header shows city and category exactly once; with a bio it is unchanged; owner view has the chips and no fallback line.

## Verify
`npm run test:unit` for the touched files, `npx tsc --noEmit -p tsconfig.app.json` (or the config the CI uses), `npm run check:mojibake`.
PR body from the repo template, with "Verified on real data" and "Phone QA" sections; state what was not verified.

## Design
Owner-picked mockup (Look B): https://claude.ai/artifact/7AEWqkpL7VZvjQT25ZfJgy
