# Brief: Finished pop-up fix 1 (Close button + the page behind the pop-up)
Brief-version: 2
Branch: claude/match-finished-popup
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of branch claude/match-finished-popup (no PR yet): push to the same branch, open ONE PR if none exists.
Size: 5 files, about 150 lines

## Goal
Dell walk 2026-12-11 at 390x844 of /account/p3/fixture/events?case=offcal (preview of head c5bf5f426) vs frozen frame offcal (plans/specs/night-timeline/offcal.png, spec docs/design/match/finished-popup/offcal.md): 10.5% of pixels differ. The sheet (title, text, See your events, OK) already matches. Two differences remain; fix both, flag organiserMatchFinishedPopup only (flag off and every other fixture case unchanged).

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. No field, state or option is added: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
1. The sheet's Close button: live shows a focus ring box and an underline; the frame shows neither (orange text only, no box). Sheet.tsx auto-focuses the first button and p3-link underlines. In FinishedPopup.tsx SHEET_CSS add `text-decoration: none; outline: none` for the `.p3-sheet-head .p3-link` rule (Sheet.tsx itself is not touched).
2. The page behind the sheet. Frame: chips "Fridays" (selected: 2px #1d0a03 border) and "Sundays"; under them "Bachata Fridays" with a grey pill "Finished"; NO Share button, NO "Edit every ..." button, NO "Or one event" strip; then "Next party" with ONE tile "Sat 19 Dec" named "Christmas Social"; then the "Past parties" row. Live shows the Sundays chip selected, a "Live" pill, Share, "Edit every Sunday" and the Sunday date strip, and the chips row is missing. Make flag-on offcal show the frame: the ended Fridays series is a CHIP and is the selected one; for a selected series whose pill is Finished render only the name + pill (no Share, no Edit every, no Or one event, no date strip); "Next party" lists the other coming one-off parties as today. Fixture offcal in src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx: Fridays ended (no coming dates, a past one only), Sundays live (SUNDAYS), Christmas Social live ['2026-12-19'], PAST. Real-data rule: an ended series that has old dates must never appear as a chip anywhere else (only this popup background may); keep that behind the flag organiserMatchFinishedPopup via a prop from FinishedPopup/the fixture (e.g. R4EventsMatch gets an optional `showEndedChip?: string` id), so live My events with the flag off or on is unchanged.
Measure every box of the frame in the spec against the live fixture at 390x844, as the previous worker did; no visible difference may remain behind the scrim (the bottom tab bar is under the sheet in the frame: ignore it).

## What main lacks
- selected Finished series shows name + pill only in the popup background -- grep: showEndedChip
- Close without underline/outline in the pop-up -- grep: outline: none

## Files
- src/modules/organiser/p3/screens/FinishedPopup.tsx (new on branch)
- src/modules/organiser/p3/r4/R4EventsMatch.tsx
- src/modules/organiser/p3/r4/r4EventsMatch.css (only if a rule is needed)
- src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx
- src/modules/organiser/p3/r4/__tests__/eventsFixture.flag.test.tsx (extend case offcal: two chips, Fridays pressed, Finished pill, no share button, no edit-all button, no dates strip, Next party tile Christmas Social)

## Do NOT touch
INVENTORY.md, R4Shell.tsx, Sheet.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-finished-popup; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies run, per-job table in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
