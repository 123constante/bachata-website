# Profile tap: every state of the drawing

Source: `src/components/profile-loading/ProfileLoading.tsx` (moved from `prototype/profile-tap/`).

| # | Shape | State | Drawn by |
|---|---|---|---|
| 1 | organiser | loading | /account, organiser home while its code loads |
| 2 | organiser | failed | /account, organiser home after 15 seconds |
| 3 | dancer | loading | /account in the real dancer shell, /app/home while the gate answers |
| 4 | dancer | failed | same places, failed read or 15 seconds |
| 5 | unknown | loading | /account and /finish-profile on a first tap |
| 6 | unknown | failed | same places, failed read or 15 seconds |

Coverage: 6 of 6.
