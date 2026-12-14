# Handover: extra date S4b fix (flag organiserExtraDate, off)
- B1: `refusalText` shows the friendly text from `commandErrorMessage` as it is (has_bookings, past_date, OFFLINE_SAVE_MESSAGE, generic). Fallback "That did not work. Nothing has changed." only for an empty error. Dead code-matching lines removed. Tests run the real `commandErrorMessage` chain; they failed on head 295a7e9 first (11 failures), pass now.
- N1: EditorV2 remembers each date's day; when the shown night vanishes (flag on only) it shows the next coming date after it, else the last coming. Helper `nextComingAfter` in RemoveExtra.tsx, unit tested. No browser test of the EditorV2 wiring itself.
- N3: popstate while sending re-pushes the history entry and keeps the sheet open. Tested.
- Not done: N2, N4 (nits, not in brief). No browser walk, no prod shape survey.
