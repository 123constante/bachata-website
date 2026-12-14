# Extra date S4a fix 5 handover

## Done
- `EditorV2.tsx` (dates-list wiring only): "+ Add a date" now sets `addAfterList` ref and calls `navigate(replace)` without using its return. A `useEffect` on `datesOpen` opens the form once the committed location has the list closed, so the form's `pushState` can only come after the list entry's replace. `addFormOpen` state moved above the effect, unchanged otherwise. Flag off: untouched path.
- Test `datesPick.dataRouter.test.tsx`: new case records `pushState`/`replaceState` order; the router's replace navigation returns nothing and writes history 200ms late (as in the app). Asserts replace before the form push, then phone Back closes the form only.
- Failed on old head 73850cba1 (`expected 1 to be less than 0`); passes on the new head. The other 4 cases pass on both.

## Found
react-router 7.18.7 (`node_modules/react-router/dist/development/chunk-Z7SQORRT.mjs`): `useNavigateStable` is `async` and `await router.navigate(...)`. The old `.then` therefore ran on a promise the app did not tie to the history write. The app's observed order (form push, then replace) is reproduced only by simulation; I did not find the exact cause in the library, and did not walk the preview.

## Not verified
- No 390x844 browser walk or real-device Back on a preview (not run in this session).
- Full CI gates (`pre-ship`) not run; only `src/modules/organiser/p3/v2` vitest and tsc.
