# INVENTORY: clock reads in src/pages/FestivalHub.tsx (P248)

| Read | Can differ server vs first client render? | Handling |
|---|---|---|
| `londonTodayKey()` in the list `select` (was) | YES, after London midnight on an edge-cached doc | Replaced by `useLondonToday(serverTodayKey)` (pinned first render) |
| `getCountdown` -> `new Date()` | Yes, but only called inside `mounted &&` | Already mount-gated, left |
| `const now = mounted ? new Date() : null` | Yes, but null until mounted | Already mount-gated, left |

Coverage: 3 / 3 handled (1 fixed, 2 already gated).
