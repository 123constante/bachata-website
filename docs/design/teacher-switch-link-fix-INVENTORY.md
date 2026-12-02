# Inventory: teacher-switch-link-fix

Touched: `src/modules/areas/home/SwitcherSoonR4.tsx`, `src/components/account/profiles/__tests__/teacherSwitchLink.test.tsx`.

| Row / test id | Where | Keep / change |
|---|---|---|
| in-card "Coming soon" heading li (teacherLink && soon.length > 0) | SwitcherSoonR4.tsx ~61-63 | CHANGE: delete |
| `profile-switcher-teacher` link row | SwitcherSoonR4.tsx | keep |
| `profile-switcher-soon-<role>` grey rows + own chip | SwitcherSoonR4.tsx | keep (borderTop after Teacher link stays) |
| `!teacherLink` outer h3 and aria-label logic | SwitcherSoonR4.tsx | keep |
| new test: held teacher + DJ picked, flag on: one "Coming soon" text (DJ chip) | teacherSwitchLink.test.tsx | add |
