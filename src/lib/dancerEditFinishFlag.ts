/**
 * Switch for brief 6 (F10, F13): Edit my profile is easier to finish and passes the access checks.
 * ON = a sticky Save bar while the form has changes, Languages shows only the chosen chips until the
 * dancer types a search, 44px language rows, and the contrast / label fixes on Edit and the tab bar.
 * OFF = everything exactly as before. VITE_ENABLE_DANCER_EDIT_FINISH=true turns it on.
 */
export const editFinishFlag = {
  on: import.meta.env.VITE_ENABLE_DANCER_EDIT_FINISH === 'true',
};
