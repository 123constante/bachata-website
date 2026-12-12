# New event page, part E1 fix round (review 3070-r1 = FAIL)

Size: 5 files, 250 lines
Repo 123constante/bachata-website. Same branch `claude/new-night-e` (PR #3070), head f4f53cf70. Flag `organiserMatchCreate` stays off.
Design is unchanged: `docs/briefs/new-night/golive-gaps.json` on `brief/new-night-e`. Full review: `docs/review/3070-r1.md` on branch `claude/review-3070-r1`. Read it first.

## Inventory first
Put this in your final commit message body: every check that `liveBlock` and `missingForLive` make in `model.ts`, and every `save.state` value in `useCreateSave.ts`, each with what this page now shows for it (file:line). End with a coverage count.

## Files (all under `src/modules/organiser/p3/new/`)
`NewNightPage.tsx`, `SheetGaps.tsx`, `newNight.css`, `__tests__/newNightGaps.test.tsx`, and `newNightSheets.tsx` only if needed.

## Fix all of these
1. `save.state.s === 'details'`: show the same card as `CreateStepsV2.tsx` (~226-232): `RESULT_COPY.detailsTitle`, `detailsBody(name)` and the "Answer the questions" link to `p3StartReview(organiser.id)`.
2. When `gaps()` is empty but `liveBlock(live, today, hasCover)` is not null: show that sentence on the page (role="alert") and do not call `save.run`.
3. `partial` state: use the wizard's mapping (`CreateStepsV2.tsx` ~206-216): `notSavedLine(left, today)`, then the message only when non-empty, then `RESULT_COPY.partBody`. Show no card when the message is empty (the gate sheet is the answer). Share the code, never copy the words.
4. While `save` is busy nothing on the page can open a sheet, and any open sheet closes when the save starts, so nothing can be typed that the running save would drop.
5. The refused test must assert the server's mapped words (`commandErrorMessage`) and that `nn-golive` is enabled again.
6. Add tests: switch off; Go live disabled and sheets unopenable while busy, with no second `series.set_lifecycle`; `details`; live-block sentence (past first date, venue with `cityName: null`); partial card. Count commands only after navigation has happened.

Do not change `useCreateSave.ts` (finding 7 is handled separately). Each new test must fail on f4f53cf70.
