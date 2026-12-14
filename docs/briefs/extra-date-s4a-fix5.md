# Extra date S4a fix 5: add form still opens before the list's history entry is replaced

Size: 3 files, 90 lines
Design: docs/design/extra-date frames 28-33 (on branch brief/extra-date-s4)

Branch: claude/extra-date-s4a-list (PR #3178), head 73850cba10df3eace43aa0c8ee1629e472e7b7da. Flag `organiserExtraDate`. With the flag off nothing may change.

## Still broken on the real app
"All dates", "+ Add a date", phone Back reopens the list. Fix 4 did not work. History calls recorded on the deployed preview of this head (390x844, Chromium):

    pushState {"usr":{"datesPage":true},"idx":1}   t1203   (list opened)
    pushState {"addDateForm":true}                 t1288   (form pushes first)
    replaceState {"usr":null}                      t1289   (router replace lands on the FORM entry)
    Back -> pop {"usr":{"datesPage":true},"idx":1}          (list reopens)

So `Promise.resolve(navigate(...)).then(() => setAddFormOpen(true))` in `EditorV2.tsx` does not wait for the history write in this app. Do not depend on what `navigate` returns. Open the form from committed location instead, for example: set a pending ref on tap, and a `useEffect` on `datesOpen` opens the form once `datesOpen` is false. Check how react-router writes history before it updates state, and say in the handover what you found (installed version and file).

## Test
The existing data-router test passed although the app fails, so it does not copy the app. Make one case fail on 73850cba1: record the order of `window.history.pushState` / `replaceState` calls and assert the list's replace comes before the form's push, with `navigate` behaving as in the app (returns nothing / resolves before the write). Say in the handover which run failed on the old head and passed on the new.

## Keep
Phone Back from the form closes the form only, same night, list stays closed. X or save then phone Back leaves the editor. Picking a date in the list is unchanged. Another session works on the organiser screens: keep the `EditorV2.tsx` change to the dates-list wiring only.

Write docs/briefs/extra-date-s4a-fix5.handover.md: what was done, what was not verified.
