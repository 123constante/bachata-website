# home-simple fix1 handover

Done: More row (`.r4d2-dmore`) now matches spec-17: 18.9px text row, margin-top 26px, no min-height / negative margins; 44px tap area kept via `::after`. Hero heading/sub/button CSS already matched spec-17 internally (28/33.6 m8; 16/21.6 m10; 60px btn m26), asserted in `r4HomeSpec17.test.ts`.
Note: the walk's absolute y offset (heading 91.8 vs 140.9, ~49px) is the same for heading and sub and is not caused by hero CSS; the heading-to-More gap was 12.5px short and is now fixed. A remaining uniform shift would come from the page shell above the hero, not touched here.
Tests: `npx vitest run src/components/account/profiles src/modules/organiser/p3/r4` 89 files / 2670 passed.
Not verified: browser walk at 390x844 (not run, per brief).
