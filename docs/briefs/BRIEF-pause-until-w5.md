# BRIEF: Pause until a date, Website slice W5 (year rule + wording to mockup v4)

Brief-version: 2
Size: 5 files, 300 lines
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (mockup v4: tile + year cases). Spec JSONs: docs/briefs/pause-until-app/spec/ (public.json, paused.json, back-on.json, blocked.json). Ignore the `nav` bar and the state buttons (tool chrome). Owner click 2026-12-16: fix year and wording/layout to the mockup; weights and sizes stay in the live style (the mockup is redrawn to match afterwards, not your job). Behaviour: docs/briefs/pause-until-app/FEATURE.md.
Repo: 123constante/bachata-website. Base: origin/main (832d109b2 or newer). New branch claude/pause-until-w5, one PR. Stop after the push and report. Never merge or approve.

FIRST write docs/handover/pause-until-w5-INVENTORY.md: every place a pause date is printed (EventPausedBanner.backOnLabel, PausedCard head and noDate, PauseUntilSheet picks/target/blocked list, shortDay callers, BentoPage paused banner) against the four mockup cases, file:line, GAPs, ending with a coverage count.

BUILD behind the EXISTING switch flags.pauseUntil (OFF = byte-for-byte today). No new switch.

1. YEAR RULE (one helper, one place; add `longDay(key, today)` next to shortDay in src/modules/organiser/p3/v2/eventStatusModel.ts, reuse it in the public banner via a shared export): print the year ("Wed 20 Jan 2027") when the date's year differs from the London year of today OR the date is more than 183 days after today (London keys, naive date maths, never Date/Intl on the key). Otherwise no year ("Wed 20 Jan"). Apply to: sheet quick-pick sub labels and chosen-date line (EventStatusSheets.tsx), blocked-sheet date list and its title line, paused card head ("Paused, back Wed 20 Jan 2027"), card changed toast, public banner. Quick-pick sub label for "1 month" must read "Wed 20 Jan 2027" when the rule says so (mockup back-on.json).
2. PUBLIC BANNER (EventPausedBanner.tsx, flag ON only): bold line "On hiatus · PAUSED" (the separate PAUSED chip is not drawn when flag is ON); second line "Back on <longDay>." when backOn is a real future key, else "Check back later or follow the organiser for updates." Flag OFF: unchanged. Also check and fix if real: paused page shows a date tile BEFORE the back-on date; the tile must not claim a coming night on a paused series. Report what you found in the handover either way.
3. PAUSED CARD (PausedCard.tsx, flag ON): add the in-card header line from paused.json: name, then "Every <weekday> · Paused" (series name in bold above, weekday from the series rule via the existing ownerWeeklyRule/weekdayName; if no weekly rule, just "Paused"). Keep Resume now / Change the date as they are.
4. Sheet default button stays "Pick when it is back" (already matches).

Tests: year rule table (same year <=183 days no year; next year with year; >183 days same year with year; today; leap day; Dec 31 to Jan 1), banner flag off / on date / on null / on past, card header with and without weekly rule, sheet labels. Update the existing W2-W4 tests that pinned "never a year". Handover docs/handover/pause-until-w5.md with Verified / Not verified. PR body per ticket text.

## Files
- src/modules/organiser/p3/v2/eventStatusModel.ts
- src/modules/organiser/p3/v2/EventStatusSheets.tsx
- src/modules/organiser/p3/v2/PausedCard.tsx
- src/modules/event-page/bento/EventPausedBanner.tsx
- src/modules/event-page/bento/BentoPage.tsx

## What main lacks
- extends: shortDay never prints a year; public banner says "On hiatus — no upcoming dates" + chip; paused card has no name/weekday header. -- src/modules/organiser/p3/v2/eventStatusModel.ts
