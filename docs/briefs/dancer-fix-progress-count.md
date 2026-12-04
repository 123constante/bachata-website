# BRIEF 5: one profile-progress fact, in plain words

Fixes: F6 (P2), F7 (P3), F8 (P3), F12 (P3). Repo: Website. Behind a switch, off. No code in this brief.

## Problem

- Your areas shows "Dancer, 5 answers left". Home and Me show 70% and one step, "Add when you started dancing". Same person, same moment, two answers.
- The step sentence reads "Add when you started dancing towards 100%."
- A new dancer's Home shows "0 nights out" and "0 this year" side by side.
- `/app/welcome` shows the sign-up questions again to a dancer who has finished them, with the tabs still on screen.

## Decisions (owner, 2026-12-04)

- The count is the server strength `missing[]` steps (what Home and Me already read). Shown on Me AND Your areas. Teacher and DJ rows keep `stepsLeft` unchanged. The organiser helper `requiredLeftText` output is unchanged.
- Words: "One thing left: <step>" / "N things left".
- Other readers that must agree, add to the table test: SwitcherAreas.tsx, YourAreasPage.tsx, RoleAreaPage.tsx, the account home areas row (accountAreasWords), ContinueAsPage.
- Update src/modules/areas/home/__tests__/areasConsistency.test.tsx (about line 140) for the dancer row.
- The /app/welcome redirect for a finished dancer reuses OnboardingScreen's leaveFor.

## Files (max 5; a 6th only if unavoidable, say so in the PR)

- `src/modules/dancer-app/api/nextStep.ts` (line 65: the "towards 100%" sentence)
- `src/modules/areas/home/areaStatus.ts` (where the dancer row gets "N answers left"; it uses `requiredLeftText` from `src/modules/organiser/shared/profileProgress.ts`, do not change that shared helper's output for organisers)
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx` (the two zeros)
- the `/app/welcome` route guard (find from `src/modules/dancer-app/shell/DancerAppShell.tsx` and the dancer app route list)
- one table-driven test file

## Acceptance test

1. For each real profile shape (no role; no bio; no "dancing since"; all filled), the dancer row on Your areas and the strength card on Me state the same number of things left. One shared mapping, one table-driven test covering both screens. Run the test against today's code first: it must fail on the 70% / "5 answers left" shape.
2. The step sentence is a plain sentence for every step label (table over all steps); none ends "towards 100%".
3. A dancer with 0 nights sees one zero line on Home, not two.
4. A finished dancer opening `/app/welcome` lands on `/app/home`; an unfinished dancer still sees the questions.
5. Switch off: unchanged.

## Screens to re-walk

`/app/home`, `/app/me`, `/account/areas`, `/app/welcome` with the test dancer (missing "dancing since").
