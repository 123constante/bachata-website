# Teacher styles tick list (P469): handover

**No PR is open yet.** The only way to open one from this session is `gh api`, which the ticket forbids (`gh pr` is refused here), and the bot opens PRs only for `claude/**` branches. Open one from `draw/teacher-styles` to `main` with the title and body below. The CI label checkers pass on this body.

- Done: every build item in the brief, tests for each done sentence, walk at 390 and 320.
- Left: open the PR, add its preview URL to the body (api.vercel.com is blocked from here), read the CI checks.
- tsc run on 477431e: 0 errors in branch files.
- Not verified: CI per job (no PR), Vercel preview, a real phone, a live signed-in save.

## PR title
feat(teacher styles): tick list on real data (P469)

## PR body
    ## Summary
    Connects the approved teacher styles tick list (P469) to real data. A teacher with no saved styles starts ticked from their dancer profile, and nothing is stored until Save. One style list (`teachingStyles.ts`) now feeds the teacher page, the P3 sign-up step and the public grouping. The four frozen screen files are unchanged. No switch, no SQL; undo = revert this PR.
    
    ## Inventory: places that offer, save or group a teaching style (8 of 8)
    - [x] Teacher page and teacher wizard step: tick list, pre-tick through `useSuggestedStyles`
    - [x] `roleModel.ts` `diffPatch`: both sides tidied for `teaching_styles`
    - [x] P3 sign-up step (`personModel.ts`, `PersonFlow.tsx`): same names, tidied, pre-tick in the draft only
    - [x] Public Styles boxes (`DancerCards.tsx` `styleFamilies`): Urban, BachaZouk, ConRi, Bachatango under Bachata
    - [x] Go-live question (`golive/roleQuestion.ts`): unchanged. Free text, not in the brief; old spellings typed there are tidied on the next teacher save
    - [x] Go-live key (`goLiveKeys.ts`): unchanged. Only checks that a style exists
    - [x] Teacher world and person template models: unchanged. They print the stored names, no list and no grouping
    - [x] Teachers directory (`otherCities.ts`): unchanged. Passes stored names through
    
    ## For the reviewer
    - **Cleared styles come back as suggestions.** A teacher who unticks everything and saves stores an empty list. The page then pre-ticks the dancer styles again, and saving any other field would store them. Production holds an empty list for all 14 teachers without styles and no nulls, so "never answered" and "cleared" look the same. Fixing it needs a frozen screen or a server change.
    - A single typed word of about 40 unbroken letters is cut off at the edge of its chip on 390 and 320 (the page itself does not scroll sideways). No stored value is like that; the chip is a shared, frozen component.
    - The shared hook takes no role, so the DJ details page also makes the dancer read. It shows nothing from it.
    - "Bachata moderna", "Tradicional" and "Bachata tradicional" also count as old spellings, so one list covers the dancer names too.
    - On the P3 About step the starter sentence uses saved styles, so an unsaved pre-tick is never written as fact.
    
    ## Tests changed, and why
    - `areas.screens`, `areas.fixpass`: five tests drove the old type-in styles box that the approved tick list replaced. The type-in list checks now run on "Kinds of private lesson", with a matching test for the tick list.
    - `roleModel`, `personModel.matrix`: expected values changed from "Sensual" to "Bachata sensual"; the "ba" search now also finds BachaZouk and Bachatango.
    - `restoreDancerPage`: Bachatango is now under Bachata (in the brief).
    - `goLiveWalk.matrix`: rendered inside the app's query provider, which the styles field now needs; no assertion changed.
    - `areas.fixpass`, `roleModel`, `goLiveWalk.matrix` and `personModel.matrix` are outside the brief's file list; they had to change to match it.
    
    ## Verified on real data
    - Shapes surveyed: read-only counts on production. Teacher styles: 14 empty, 20 with 1 to 11 styles, 0 null; old spellings present are Traditional 6, Brazilian Zouk 2, Bachata Influence 2, Sensual 2, Bachata Fusion 1; off-list are Bachata 4, Cha cha cha 2. Dancer styles: 270 empty, 110 with 1 to 9 styles, including unknown names (Urban Kiz, Tarraxo).
    - Checks run: full offline unit suite 41,819 of 41,826 passed; 5 failures in goLiveWalk were a missing test provider, fixed and re-run green; 2 in listingRequestForm (not touched here) failed only in the full run and pass alone, so CI should confirm them; tsc 0 errors; knip no new findings; dancer-area isolation, mojibake, integrity and hook lint pass; one code review round (one finding fixed, one listed above).
    - NOT verified: signed in against the live server; e2e smoke and perf budget were not run locally. `check:images` with AUDIT_STRICT=1 is red on files this PR does not touch.
    
    ## Phone QA
    - Sizes checked: 390x844 and 320x844
    - Walked: teacher page (pre-ticked then saved, old spellings, no dancer profile), P3 styles step with Continue, public Styles box, in local Chromium with the server answers faked in production shapes. No sideways scroll; chips at least 44px high
    - Not verified: a real phone; the Vercel preview
    
    🤖 Generated with [Claude Code](https://claude.com/claude-code)
    
    https://claude.ai/code/session_01WoGkiD3Mzk9YwiDmeotHg7

## Fix 2 (review r2, B1b): `/account/p3/start`

- Done: both P3 routes seed from `useTeacherSeed` (`personApi.ts`); `['p3-ob','teacher']` added to `PERSON_STALE_KEYS`; `onboardingTeacherFresh.test.tsx` (3 of its 4 tests fail without the fix, the typing guard passes either way). Code commit 7204d45.
- Checks, run in this sandbox (not CI): tsc run on 7204d45: 0 errors in branch files. Unit tests in 3 shards: 17 failures in 5 contract / integrity-guard files, the same count in those files on `origin/main` here; the rest pass. knip, dancer-area isolation, mojibake, integrity: pass.
- Not verified: CI per job, Vercel preview, 390x844 / 320 browser walk (no screen change), real-data shape survey, live signed-in save.
- Older, not changed: eslint reports 2 `react-hooks/refs` errors in `PersonFlow.tsx`'s photo code; a failed refetch of the dancer, intent or organiser read can still swap the screens for the error screen (review r2 F1).
- Left: PR 3573 body and checks.
