# Teacher switch link: INVENTORY

Flag `teacherSwitchLink` (VITE_ENABLE_TEACHER_SWITCH_LINK), OFF. OFF = every row below as today.

## SwitcherSoonR4.tsx (the top-right Switch sheet)
| Item | Where | Flag on |
|---|---|---|
| Coming soon card `profile-switcher-soon` | SwitcherSoonR4.tsx:41 | KEEPS (teacher dropped from list when held) |
| Coming soon row `profile-switcher-soon-{role}` | :47 | KEEPS |
| Link card `profile-switcher-links` | :68 | KEEPS |
| Add row, Settings row (props) | :69, :80 | KEEPS |
| Your areas link `profile-switcher-your-areas` | :71-79 | KEEPS |
| No-query-client fallback | :88-92 | KEEPS (no roles read) |
| Teacher link `profile-switcher-teacher` | new, in the Coming soon card, above its rows | NEW |

## OtherPagesR4 (organiser Switch page, switch/index.tsx)
| Item | Where | Flag on |
|---|---|---|
| Card `switch-other-pages` | index.tsx:~76 | KEEPS |
| Coming soon row `switch-soon-{role}` | :~79 | KEEPS (teacher dropped when held) |
| Link `switch-area-{role}` (dancer) | :~89 | KEEPS |
| Link `switch-area-teacher` | new, from links list | NEW |

Coverage: 6 + 4 existing items inspected (10/10), 2 new.
