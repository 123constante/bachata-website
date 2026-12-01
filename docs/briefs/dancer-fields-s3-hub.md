# Brief: Person hub shows dancer styles, own languages and top achievements (flag off)
Brief-version: 2
Branch: claude/dancer-fields-s3-hub
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 300 lines

## Goal
The person hub (/people/:id, flags.personHub) shows the dancer's own favourite styles, the dancer's OWN languages (today it reads the DJ record, model.ts factsOf) and their top 2 achievements. Behind a new switch hubDancerFields, OFF. Switch off = hub byte for byte as today. Owner decision 2026-11-30; design = owner-picked mockup M1-hub (Denisa), canvas https://claude.ai/artifact/HuZq8dc1RKUwbstWvj42wd (light rows, green chips; the brief text below is the whole spec); email and phone never shown.

## What main lacks
- no hubDancerFields switch exists in the site flags -- grep: hubDancerFields
- hub model has no dancer styles or achievements fields -- grep: hubStylesLine

## Files
- src/lib/featureFlags.ts
- src/modules/person-page/hub/model.ts
- src/modules/person-page/hub/PersonHub.tsx
- src/modules/person-page/hub/FactsStrip.tsx
- src/modules/person-page/hub/__tests__/hubDancerFields.test.tsx (new)

## What to build
0. Write INVENTORY.md first: every field, state and option from the admin app, the current Website and the public page, each with file:line. Build only after it exists, and report the coverage count (inventory items covered / total) at the end.
1. featureFlags.ts: add `hubDancerFields: import.meta.env.VITE_ENABLE_HUB_DANCER_FIELDS === 'true'` with a 2-line comment (same style as hubOrganiserCard). Default off.
2. model.ts: add pure exported `hubStylesLine(styles)` (comma-joined, max 4 then "+N more", empty -> null) and `hubAchievements(list)` (trim, drop empty, first 2). Add optional `styles: string[]`, `achievements: string[]` to HubModel and an optional `ownLanguages` input to hubModel. Sources: view.favoriteStyles and view.achievements (already in the mapped dancer row, src/modules/profile/dancerPublicProfile.ts). Languages: the dancer's own, from `rpcLoose('get_public_dancer_extras_v1', { p_profile_id })` (src/integrations/supabase/rpcLoose.ts; same read as src/modules/going/goingRpc.ts:28), take only the `languages` array and name it with `languageNames` from `@/lib/languageNames`. NEVER import anything from src/modules/dancer-app/** (scripts/check-dancer-area-isolation.mjs rule (c) fails the PR). Keep the read in a tiny helper inside hub/model.ts or PersonHub.tsx (no new file). When the switch is on, factsOf uses ownLanguages ONLY and never the DJ record languages; when off, factsOf is unchanged. Never use extras.whatsapp.
3. PersonHub.tsx: when flags.hubDancerFields is on AND the person has the dancer role, read the extras with useQuery (key ['hub-dancer-extras', id], staleTime 5 min, failure = no languages, hub still renders). Pass to hubModel. Render below the facts strip two plain label/value rows "Styles" (green chips #E1F3EE / #0A4F41) and "Achievements" (one per line, text only, never HTML, never auto-linked). A row with no value is NOT rendered; no empty headings. Explicit px sizes (site html font ~13.5px), 44px tap targets, existing HUB/WALL tokens.
4. FactsStrip.tsx: change only if needed to carry the new rows; flag off renders exactly as today.
5. Test (vitest, table-driven, real prod shapes): switch off = model and render identical to today (incl. DJ languages still shown); switch on x shapes (full, no styles, no achievements, 10 achievements -> 2, 12 styles -> "+N more", dancer-only, dancer+DJ with different languages -> dancer's own win, extras read fails -> hub renders without languages, bio-style `<b>x</b>` achievement shows literally, no email/phone/whatsapp text ever). Run the new tests against the old code first and say so in the PR body.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
