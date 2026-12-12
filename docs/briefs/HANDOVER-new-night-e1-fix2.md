# Handover: New event E1 fix round 2 (PR #3070)
Done: (1) liveBlock `noDraftWords` option, used by NewNightPage; 4-step words unchanged. (2) VideoSheet `onBusy` prop; host ignores scrim tap and Escape while uploading. (3) flag-off test no longer swallows failure. (4) go-live "sent once" counted after the page moves to the event page.
Tests: src/modules/organiser/p3/new vitest, 37 files / 763 tests pass. tsc: 0 errors in p3/new. check:mojibake clean.
Not verified: 390x844 browser walk; new tests not run against the unfixed head; PR body not edited (gh not used); no preview URL checked.
