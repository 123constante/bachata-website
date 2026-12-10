# Brief: Organiser create: keep sent keys across a reload (G3) and send the same headers on the close flush (N3)
Brief-version: 2
Branch: claude/organiser-s2-14-g3-keys-and-header
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 4 files, 300 lines

## Goal
Both switches (organiserDraftV2, organiserLookEvents) are ON in production since 2026-12-10. Close two known gaps in the create flow: G3 (a reload after a lost create reply leaves an emptied field on the server) and N3 (the close-flush direct send is a different request from the normal send). Inventory first: write `docs/INVENTORY-organiser-s2-14.md` with a coverage line (covered N of N) before code.

## What main lacks
- extends: createSentKeys is held only in memory so a reload after a lost create reply forgets which fields were sent -- grep: createSentKeys
- the close-flush direct send omits the Content-Profile header the normal send carries -- grep: Content-Profile: public

## Files
- src/modules/organiser/p3/new/useCreateSave.ts
- src/modules/organiser/shared/selfServeApi.ts
- src/modules/organiser/p3/new/__tests__/createStepsV2.g3Reload.test.tsx (new)
- docs/INVENTORY-organiser-s2-14.md (new)

## What to build
1. Read first. On `origin/claude/review-2978-r1`, file `docs/review/2978-r1.md`, finding G3 (probes D and D2). On `origin/claude/review-2986-r1`, file `docs/review/2986-r1.md`, nit N3 and nits N1 and N2 (tests that did not pin the new code). Read `useCreateSave.ts` around `createSentKeys` (the ref, the early path, the Save path) and `rememberEarly`, and `runSeriesCommandKeepalive` in `selfServeApi.ts`.
2. G3: `createSentKeys` lives in memory only, and `rememberEarly` stores `earlyKeys` only once the row is known to exist. When a create lands with its reply lost and the read-back also fails, the keys it carried are held nowhere that outlives the page. Fix: write the keys a create carries to this tab's storage, next to the stored draft, BEFORE the create send; read them at boot and merge them into the keys the hook treats as sent, so that after a reload the emptied field is sent as empty (the same clear the answered path sends). Clear that storage with the draft on success and on discard. A refused create with no row must not leave a stale entry that clears fields on a later row. Choose the narrowest shape; the review gives two options, take the first unless you prove it wrong.
3. N3: make the close-flush direct send the same request as the normal send by adding `'Content-Profile': 'public'` (and `X-Client-Info` only if the normal send sets it from a value this file can read without the Supabase client). If the schema header is not enough to make them equal, say so in the inventory.
4. Tests, each run against unfixed code first and red there: (a) G3 probe D: first hook unmounted after the lost create and a failed read-back, a second hook mounted with the same series id, description emptied, Save: `default_description: null` is sent. (b) the same with the switch OFF (probe D2). (c) a refused create with no row leaves nothing that clears fields on a later row. (d) the direct send carries `Content-Profile: public` and `apikey`. Add the two pins review 2986 N1 and N2 asked for if they fit in the line budget (replace not push for the sid effect; the switch guard in `pick()`), else list them in the inventory as left.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Rules
Typed input is never lost on any error. Do not change the S2.6 to S2.13 rules (one write wins, at most one sync a minute, hide gap, close flush, R1, R2). Never `gh api`; read this brief by git fetch and git show; push early. Use HTML entities for punctuation in JSX. Run `npx vitest run src/modules/organiser/p3/new`, `npx tsc --noEmit -p .` and `npm run check:mojibake`. Put the PR body in the inventory doc under "### PR body" with a "## Verified on real data" section and a "## Phone QA" section that says plainly the worker did not walk 390x844. Commit message ends with the done marker the dispatch gives you.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
