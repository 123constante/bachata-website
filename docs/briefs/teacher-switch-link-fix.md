# Brief: Switch sheet: remove the stray "Coming soon" heading inside the card when Teacher is a live link
Brief-version: 2
Branch: claude/teacher-switch-link-fix
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 2 files, ~30 lines

## Goal
Production walk 2026-12-02 (flag teacherSwitchLink ON): in the top-right Switch sheet, when Teacher is a live link and DJ is still grey, a bare "COMING SOON" heading renders INSIDE the card between the Teacher and DJ rows (SwitcherSoonR4.tsx lines ~61-63), left-aligned with no padding; it looks broken. DJ already carries its own "Coming soon" chip, so the heading is redundant there. Remove it. Flag off and every other case stay byte-identical.

## What main lacks
- The in-card heading `{teacherLink && soon.length > 0 && (<li ...><h3 ...>{COMING_SOON_LABEL}</h3></li>)}` should not exist -- grep: COMING_SOON_LABEL in SwitcherSoonR4.tsx

## Files
- src/modules/areas/home/SwitcherSoonR4.tsx
- src/components/account/profiles/__tests__/teacherSwitchLink.test.tsx

## What to build
0. Write docs/design/teacher-switch-link-fix-INVENTORY.md first: the rows and test ids touched (file:line), keeps/changes.
1. SwitcherSoonR4.tsx: delete the in-card heading li. Keep the Teacher link row, the grey rows with their own chip (borderTop on the first grey row after a Teacher link stays), and the `!teacherLink` outer h3 path unchanged. Keep the section aria-label logic sensible: with a teacher link and grey rows left, give the section aria-label={COMING_SOON_LABEL}? NO: keep today's behaviour for flag off; for teacherLink leave aria-label undefined as now.
2. Test (written first, seen red): held teacher + DJ picked, flag on: no element with the heading text outside a chip inside the profile-switcher-soon card (assert exactly one "Coming soon" text, the DJ chip), Teacher link and DJ row still present. Existing matrix stays green. Run `npx vitest run src/components/account/profiles src/modules/areas/home`, `npm run typecheck`, `npm run check:mojibake`.

Must hold: flag off identical; no new writes; leave-guard kept.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; last commit subject ends with the [worker-done ...] marker.
