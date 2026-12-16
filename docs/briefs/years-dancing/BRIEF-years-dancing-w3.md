# BRIEF: Years dancing ladder W3 (onboarding steps + organiser wizard use the same list)

Brief-version: 1
Size: 5 files, 300 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7). Spec: docs/briefs/years-dancing/spec/ladder.md (exact px, colours, text) + spec/ladder-mockup.md (the CSS, incl. the .row.on::before tick). Build from the spec numbers, never from a description. Behaviour + decisions S1-S12: docs/briefs/years-dancing/FEATURE.md (read it all first).
Repo: 123constante/bachata-website. Base: origin/main. One PR. Stop after the push and report. Never merge or approve. Everything behind flags.yearsLadder (env VITE_ENABLE_YEARS_LADDER, OFF = today byte-for-byte). Expiry: release + 14 days (saves). No change to partner years. Use HTML entities in JSX, not raw Unicode punctuation. Source files over 2 KB: scripts/safe-edit.py / safe-write.py.
Needs W1 and W2 merged (YearsLadder.tsx exists).

FIRST write docs/handover/years-dancing-w3-INVENTORY.md: every field, state and option of the current Website screens and public page this slice touches (and the admin app readers of dance_started_year), file:line cited, GAPs listed against the mockup spec, ending with a coverage count. Then build.

BUILD (flag ON only; OFF = unchanged):
1. OnboardingV3.tsx (~lines 92,131,224,327-334) + neon/NeonSteps.tsx YearsNeon (line 96) + stepsV3.tsx YearsCardV3 (line 100): the years step shows <YearsLadder> (reuse, do not copy) instead of the five YEAR_BANDS_V3 rows; state holds the start year (not a band); untouched answer sends nothing (keep the existing guard at line 333, now comparing years); Continue disabled until a row is picked (years stay required in V3, see modelV3.ts line 77 `case 'years': return d.band !== null` -> year !== null). Existing step chrome (title, Back, Continue) unchanged.
2. onboarding/optional.tsx YearsCard (line 22) + model.ts (lines 64-70): same list, same save; stored year via startYearForRow.
3. src/modules/organiser/wizard/registry.tsx line 136: the typed "Year you started" text step becomes the list step behind the flag (same field dance_started_year, same save); flag OFF keeps checkYear text step.
4. Tests: each flow flag off/on: pick, save payload now-N, skip, resume lands on stored row, old band ids not used when on, wizard save.
Do NOT delete YEAR_BANDS / YEAR_BANDS_V3 / EXPERIENCE_BANDS yet: they retire in the sweep PR after release (flag off path still needs them).
Handover docs/handover/years-dancing-w3.md: Verified / Not verified.

## Files
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
- src/modules/dancer-app/screens/onboarding/neon/NeonSteps.tsx
- src/modules/dancer-app/screens/onboarding/stepsV3.tsx
- src/modules/dancer-app/screens/onboarding/optional.tsx
- src/modules/organiser/wizard/registry.tsx

## What main lacks
- extends: onboarding and wizard each have their own years input (bands 0/2/5/10/16, bands 0/1/4/8, typed year). -- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx
