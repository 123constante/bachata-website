# Extra date S4a fix 4 handover

## Done
- B1: `EditorV2.tsx` "+ Add a date" in the list now opens the form only after the router's replace has committed (`Promise.resolve(navigate(...)).then(() => setAddFormOpen(true))`), so the form's own history entry is pushed after it. Phone Back from the form closes the form only; after X or a save the next Back leaves the editor.
- B2: new `__tests__/datesPick.dataRouter.test.tsx` on `createBrowserRouter` + `RouterProvider` with an async pass-through `dataStrategy`. Cases: "+ Add a date, then phone Back", "Add a date, X, then phone Back", double tap on "All dates", double tap on "Back".
- N1/N2: one ref guard (`datesBusy`) in `setDatesOpen`, reset when the open state changes.
- N5: `datesSheet.css` panel, title and hint rules repeated with the `.ev2-sheet-page` extra class.
- Flag off: no change (all edits are inside the `organiserExtraDate` branches).

## Evidence
- With the `EditorV2.tsx` change stashed (the 7d58a36 behaviour), the two B2 cases FAIL (the list reopens on Back: "Found multiple elements by dates-row"). With the fix, all 4 pass.
- The two double-tap tests pass on the old code too in jsdom (fireEvent clicks may not reproduce the real pop timing), so they guard against regression but do not prove N1/N2.
- `npx vitest run src/modules/organiser/p3/v2`: 100 files, 1303 tests pass. `check:mojibake` clean.
- tsc (`tsconfig.app.json`) run: 0 errors in EditorV2.tsx and the new test.

## Not verified
- No browser walk at 390x844 and no Dell/phone walk on the preview (real history timing, header vs frames 28-33).
- Full `pre-ship`, CI jobs and `/code-review` not run. `scripts/prepush-check.mjs` does not exist here.
- N3 and N4 left as they are, per the brief.
