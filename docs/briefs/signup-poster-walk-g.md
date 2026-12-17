Sign-up poster walk fixes G: fonts, padding and error screens

Brief-version: 2
Branch: claude/signup-poster-walk-g
Size: 5 files, ~200 lines
Model: sonnet (look only)
Design: frozen mockup, spec files `docs/design/signup-poster/spec/<Case>.json` + `journey.html.md` on branch brief/signup-poster (`git fetch origin brief/signup-poster`, `git show`; never `gh api`)

## Rules
Only the poster sign-up path (flags.dancerSignupPoster) changes. Flag OFF, and screens already live in prod (gig poster, neon, edit profile), stay exactly as today. Found by a live walk at 390x844. Inventory first: write INVENTORY.md (every poster state you touch, with file:line), report the coverage count in the PR body, do not commit it.

## What main lacks
- extends: the poster sign-up and /auth screens -- grep: poster-signup

## What to build
1. Bold text: `shell/gigPosterFlag.ts` loads Bricolage Grotesque 500,700,800 but the mockup uses 400,600,800, so weight 400 and 600 text renders bold. Load the right weights for the poster sign-up and /auth poster screens only (for example @font-face under a distinct family name in a new CSS file used by those two stylesheets). Do not change how the live gig poster screens render.
2. /auth: `p` line-height renders 26px (global p rule beats `.ap` line-height: normal). Placeholder is blue-grey, spec is warm grey. The autofocused code box draws a double ring; keep one visible focus style matching the spec.
3. Onboarding and photo steps: the app shell `.da-content` pads 12px at the sides, the mockup 18px. Fix for the poster sign-up only.
4. Save error (case Save-failed), every question step including step 1 roles (RolesCardV3 draws it grey): the line in the spec's red 14px/600, a "Message us on WhatsApp" quiet button under it, and the main button reads "Try again". Use the existing message-us URL helper (dancerMessageUsUrl). Validation messages and the bad-link line keep their own look and no WhatsApp button.
5. Offline (case Offline): on the photo step, when the browser is offline, the line under the title and the disabled "Use this photo" button follow the spec; back online restores the normal step. Typed or picked input is never lost.

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. src/modules/dancer-app/screens/onboarding/posterSignup.css
2. src/pages/authPoster.css
3. src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
4. src/modules/dancer-app/screens/onboarding/stepsV3.tsx
5. one new font CSS file next to posterSignup.css

## Checks
Unit tests, `npm run typecheck`, `npm run lint` (no raw Unicode punctuation), knip, perf budgets, every other CI step that applies. One EARLY checkpoint push ([skip preview]) then the final push. If something cannot match the spec or needs another file, say which and why on this issue and stop.
