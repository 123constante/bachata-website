# Switch sheet v2 INVENTORY (flag switchSheetV2, off)

Source: website repo only. GAP: the admin repo (bachata-admin-11april) is not reachable from this worker, so no admin switcher was inventoried.

| Item | Where | Verdict |
|---|---|---|
| Trigger `profile-switcher-button`, label `profile-switcher-label` ("Switch") | ProfileSwitcherR4.tsx:~100 | keeps (same ids, same look) |
| Backdrop `profile-switcher-backdrop`, sheet `profile-switcher-sheet`, close `profile-switcher-close` | ProfileSwitcherR4.tsx | changes (new ids `switch-sheet-v2-*`; flag off keeps old ids) |
| Escape closes, backdrop closes | ProfileSwitcherR4.tsx useEffect | keeps |
| Side rows `profile-switcher-side-<key>`, Showing pill `profile-switcher-showing` | ProfileSwitcherR4.tsx | changes (big cards `switch-sheet-v2-card-<key>`, pill `switch-sheet-v2-showing`) |
| Loading / failed texts | ProfileSwitcherR4.tsx | keeps (never blank) |
| Add row + add sheet (organiser link, message-us link, Back) | ProfileSwitcherR4.tsx | changes (benefit cards, same destinations) |
| Account settings row `profile-switcher-settings` | ProfileSwitcherR4.tsx | dropped (owner) |
| Your areas link `profile-switcher-your-areas` | SwitcherSoonR4.tsx | dropped (owner) |
| Coming soon rows `profile-switcher-soon-*` | SwitcherSoonR4.tsx | dropped (owner) |
| Held Teacher link `profile-switcher-teacher` to AREA_PATHS.teacher, leave-guard `pick` | SwitcherSoonR4.tsx | changes (real card; DJ added) |
| Leave guard isLeaveDirty / requestLeave | SwitcherSoonR4.tsx | keeps, now on every card |
| heldTeacher, switcherItems, sides | switchR4Model.ts, accountRouting.ts | keeps (heldDj, sheetCards, missingRoles added) |

Coverage: 12 / 12 website items covered. GAP: admin app, public page (no switcher there in this repo).

## Fix round (brief switch-sheet-v2-fix)

| Item | Where | Verdict |
|---|---|---|
| "Switch profile" heading visible: 20px, 700, #17161a, inline style | SwitchSheetV2.tsx h2 | changes |
| Avatars: photo, else white initial on the role-colour circle, 48px | SwitchSheetV2.tsx RoleAvatar | changes |
| Teacher / DJ first line = dancer name (fallback role word); role word bold in role colour on every card | SwitchSheetV2.tsx | changes |

Coverage: 3 / 3 items covered.
