# switch-pill-areas B2 inventory

AreaFrame callers (file:line):
- src/modules/areas/shared/RoleAreaPage.tsx:104 CHANGES (passes `pillRole={role}`)
- src/modules/areas/shared/RoleProfilePage.tsx:150 CHANGES (passes `pillRole={role}`)
- other callers (e.g. YourAreasPage): KEEP, no pillRole, today's header.

`where.area` checks left as is:
- ProfileSwitcher.tsx:217 and ProfileSwitcherR4.tsx:44/:82 still treat non-dancer as organiser. Unreachable here: the bar needs `flags.switchSheetV2` and `flags.switchPillAreas`; the B1 pill code handles teacher and dj.

Coverage: 2/2 role callers changed, rest keep today's header.
