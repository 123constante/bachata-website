# Brief: Dancer page shows every saved field, M1 look (flag off)
Brief-version: 2
Branch: claude/dancer-fields-s1-show
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 380 lines

## Goal
The live public dancer page (/dancers/:slug, PublicDancerPageV2) shows every saved dancer field that is public, in the owner-picked "M1" look (centred photo + name on top, then a green partner block, then one white card of label/value rows). All behind a new switch, OFF. Switch off = page byte for byte as today.

## Design
Owner-picked mockup "M1" (top + list, no tiles), canvas https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd (public page = Ricky). The spec below is the whole design; the owner said "build this" 2026-12-01.

## What main lacks
- no dancerPageFields switch exists in the site flags -- grep: dancerPageFields
- no DancerPageM1 light list view exists for the public dancer page -- grep: DancerPageM1
- partner years range is not in the public page model -- grep: partnerYearsLine

## Files
- src/lib/featureFlags.ts
- src/modules/dancer-app/public-page/PublicDancerPageV2.tsx
- src/modules/dancer-app/public-page/model.ts
- src/modules/dancer-app/public-page/DancerPageM1.tsx (new)
- src/modules/dancer-app/public-page/__tests__/dancerPageM1.test.tsx (new)

## What to build
0. Write INVENTORY.md first: every field, state and option from the admin app, the current Website and the public page, each with file:line. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
1. featureFlags.ts: add `dancerPageFields: import.meta.env.VITE_ENABLE_DANCER_PAGE_FIELDS === 'true'` with a 2-line comment (same style as personTemplate). Default off.
2. model.ts: add `partnerYearsLine(min, max)` (pure, exported) and put `years: string | null` on `practice`. Source: view.partnerYearsMin / partnerYearsMax (src/modules/profile/dancerPublicProfile.ts). Wording: min+max -> "2-5 years"; min=max -> "5 years"; only min -> "2+ years"; only max -> "Up to 5 years"; both 0 or none or min>max -> null. Existing page keeps working unchanged (the new field is additive).
3. DancerPageM1.tsx: pure view of PublicDancerPageModel, light look, explicit px sizes (the site html font is ~13.5px, rem renders small), 44px tap targets, max width 480, 12px side gutter. Order, top to bottom:
   - Back row, 44px high: label "Back" only (never "Back to <this same dancer>"; fixes the same-name label bug). Reuse the existing back link logic from PublicDancerPageV2 (keep the `back` prop rule).
   - Centred 104px photo (PersonAvatar; initials fallback on green #0A6B57), name as h1 22px, one line under it: "Dancer", nationality flag chip, city.
   - Partner block ONLY when model.practice and looking for partner: green card (#0A6B57, white text, radius 10): title "Looking for a partner", status word right ("Open"); three columns Wants (partner role), Dancing (years line), For (goals, all of them, comma separated). Hide a column with no value. Note text (practice.details) below as a normal paragraph.
   - One white card (#fff, 1px #D5DBE3 border, radius 10) of rows, label 92px column (10.5px uppercase, #4B5563) + value: Role, City, From (nationality), Languages, Dancing ("7 years" + "since 2019" only when known), Styles (green chips #E1F3EE / #0A4F41), Songs (one per line), Achievements (one per line), About (the bio, 6-line clamp + "Read more" button with aria-expanded, text only, never HTML, never auto-linked). A row with no value is NOT rendered. No empty headings.
   - Going next + Contact + Share + Join sections: keep exactly the existing sections and order, restyled only if trivial; do not change their logic.
   - Ground #EEF1F5, ink #111827, links #0A6B57. Colours as named constants at the top of the file.
4. PublicDancerPageV2.tsx: when `flags.dancerPageFields` is true render `<DancerPageM1 .../>` with the same props, else the existing teal page untouched. Do not edit the teal markup.
5. Test (vitest, table-driven, real prod shapes from __tests__/shapes.ts): flag off = existing snapshot unchanged; flag on x shapes (full, photoless, no bio, 10 songs, 10 achievements, 2000-char bio, partner years min only / max only / equal / min>max / none, looking-for-partner false, hide-surname, nameless) -> assert rows shown/hidden, no email or phone text ever, bio rendered as text (a `<b>x</b>` bio shows literally), Back label is exactly "Back". Run the new tests against the old code first and say so in the PR body.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, the person-page template (src/modules/person-page/**), any file not listed under Files. Do NOT turn the switch on. Do NOT add a dated-achievement year yet (the public RPC has no year until a later slice). Do NOT change the Going logic (separate job). Email and phone stay private: never rendered.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
