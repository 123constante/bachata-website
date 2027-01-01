# Brief: Teacher joining: accept a UK mobile typed the home way
Brief-version: 2
Branch: claude/p982-uk-number
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 60 lines
Design: none (no screen change; same screens, same words)

## Goal
On the teacher joining WhatsApp step, and the "How do students ask?" step, a UK mobile typed 07700 900123 is refused ("Type the number with its country code"). Accept it and save it as +447700900123. The profile edit form already does this (`withUkCode` in detailsModel.ts).

## What main lacks
- extends: teacher joining steps accept 07700 900123 -- grep: withUkCode

## Files
- src/lib/phoneRules.ts
- src/modules/areas/shared/detailsModel.ts
- src/modules/teacher-way-in/TeacherDancerJourney.tsx
- src/modules/teacher-way-in/LessonStep.tsx
- src/modules/teacher-way-in/lessonSave.ts
- src/modules/teacher-way-in/__tests__/privateAsk.test.ts
- src/modules/teacher-way-in/__tests__/TeacherDancerJourney.test.tsx
- src/modules/teacher-way-in/__tests__/LessonsPage.test.tsx

## What to build
1. `src/lib/phoneRules.ts`: move `withUkCode` here from `detailsModel.ts` and export it:
   `const digits = stripPhonePunct(typed); return /^07\d{9}$/.test(digits) ? `+44${digits.slice(1)}` : typed;`
   `detailsModel.ts` imports it (drop its own copy and the now unused `normalizeLocalDigits` import).
2. `TeacherDancerJourney.tsx`, step `wa`: check `askHref('whatsapp', withUkCode(wa))`; in `saveOwnAnswer` save `withUkCode((a.wa ?? mine.whatsapp ?? '').trim())`.
3. `LessonStep.tsx`: the ask check uses `withUkCode(typed)` for whatsapp only. `lessonSave.ts` `contactToSave`: return `{ whatsapp: withUkCode(value) }`.
4. `askHref` stays strict (stored-value check); do not change `privateAsk.ts`.
5. Tests: privateAsk.test.ts new case (contactToSave: 07700 900123 gives +447700900123; 020 7946 0000 stays). TeacherDancerJourney.test.tsx around line 202: refused value becomes 020 7946 0000; then type 07700 900123 and expect the save and the `ask-whatsapp-value` text to be +447700900123. LessonsPage.test.tsx around line 153: stored value becomes 020 7946 0000 (still refused).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because the joining steps need a sign-in, unchanged
- No signal: n/a because the save path and its retry are unchanged
- Reload or Back: kept typed text is converted at check and save, so a resumed journey saves the same
- Second save: the converted number equals the stored one, so nothing is sent again
- Account type: teacher joining only; profile edit form behaviour unchanged
- Off or not loaded: n/a because no new switch or load

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
