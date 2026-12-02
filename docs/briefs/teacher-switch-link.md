# Brief: Switch sheet: held Teacher row becomes a live link to /account/t (flag off)
Brief-version: 2
Branch: claude/teacher-switch-link
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, ~150 lines

## Goal
Owner decided 2026-12-02 (mockup https://claude.ai/artifact/EYd9t5gpngKpWjYdApgcUv): in the top-right Switch sheet (SwitcherSoonR4) and the organiser Switch page (OtherPagesR4), a person who HOLDS the teaching role (my_roles_v1 row role teacher, active) gets a live Teacher link to /account/t, behind a new switch, OFF. Not held but picked at sign-up stays the grey Coming soon row; DJ unchanged. Claiming/invites and any restyle of /account/t are NOT in this build.

## What main lacks
- No teacherSwitchLink flag; the R4 Switch sheet (SwitcherSoonR4.tsx) and Switch page (OtherPagesR4) show Teacher only as a grey Coming soon row, and only when picked at sign-up -- grep: teacherSwitchLink

## Files
- src/lib/featureFlags.ts
- src/components/account/profiles/switchR4Model.ts
- src/modules/areas/home/SwitcherSoonR4.tsx
- src/modules/organiser/switch/index.tsx
- src/components/account/profiles/__tests__/teacherSwitchLink.test.tsx (new)

## What to build
0. Write INVENTORY.md first (docs/design/teacher-switch-link-INVENTORY.md): every row, state and test id in SwitcherSoonR4.tsx and OtherPagesR4 (file:line), keeps/changes; report coverage count at the end.
1. featureFlags.ts: `teacherSwitchLink: import.meta.env.VITE_ENABLE_TEACHER_SWITCH_LINK === 'true'`, 2-line comment (OFF = both screens exactly as today).
2. switchR4Model.ts: add pure `heldTeacher(roles: RoleRow[] | undefined): boolean` (row teacher active) and `comingSoonRolesFor(intent, roles, linkOn)`: when linkOn and heldTeacher, teacher is removed from the Coming soon list; otherwise identical to comingSoonRoles. Keep comingSoonRoles unchanged.
3. SwitcherSoonR4.tsx: read `fetchMyRoles` (key myRolesQueryKey, already used elsewhere) only when the flag is on. Flag on and held: render a real `<Link to={AREA_PATHS.teacher}>` row, name Teacher, chevron, test id `profile-switcher-teacher`, using the same `pick(...)` leave-guard as Your areas, in the same card as Coming soon rows (above them), no Coming soon tag. Flag off: byte-identical markup.
4. organiser/switch/index.tsx OtherPagesR4: same rule: held and flag on = `<Link to={AREA_HREF.teacher} data-testid="switch-area-teacher">` in the links list; flag off identical. Hook order stable.
5. Test (written first, seen red): table-driven matrix flag on/off x (held, picked only, held and picked, neither, DJ picked, roles still loading, roles load failed) x both screens. Held + flag on = a link to /account/t; every other cell equals today. Run `npx vitest run src/components/account/profiles src/modules/organiser/switch src/modules/areas/home`, `npm run typecheck`, `npm run check:mojibake`.

Must hold: no new writes; loading or failed roles read = today's rows (never a blank sheet); typed input never lost (leave-guard kept).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
