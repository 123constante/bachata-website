# Brief: organiser "details missing" prompt, release 1, job 1 of 2 (card and Save)
Brief-version: 2
Branch: claude/page-details-build
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 9 files, 550 lines
Design: https://claude.ai/artifact/DhYyziN7KhtMcZxvw2XcEs (owner said "Build this" 2026-12-22). Source and spec: branch claude/page-details, folder prototype/page-details/.

## Inventory first
Read prototype/page-details/INVENTORY.md and CHECKLIST.md. Put a coverage count in the PR body: how many of the "Done when" items in CHECKLIST.md you covered, out of 10, and rules 12-25.

## Goal
An organiser with missing public-page details sees a "Complete your page" card on their page and in their page editor, and adds each detail with one tap on Save. The dashboard row is job 2: do NOT build it.

## What main lacks
- extends: a missing-details list shared by the card and the dashboard row, with Website (optional) and About added. -- src/modules/organiser/edit-in-place/draftModel.ts
- extends: a one-tap Save that sends only the typed field. -- src/modules/organiser/edit-in-place/EditInPlaceLayer.tsx
- extends: the card on the organiser's own "Organiser page" editor (/account/o/page). -- src/modules/organiser/page/index.tsx

## Get the approved mockup
    git fetch origin claude/page-details
    git checkout origin/claude/page-details -- prototype/page-details
The approved screen files ship: move PageCard.tsx, Meter.tsx, missingDetails.ts into src/modules/organiser/edit-in-place/ (keep markup, sizes, colours and words). Build from prototype/page-details/spec/*.json and *.png, not from this text. The spec PNGs show the Back arrow garbled: that is a rendering fault of the spec tool, not a design. prototype/page-details stays in the PR unchanged; it never reaches the live site.
main.tsx is mockup wiring only (made-up data, case buttons). Do not ship it, its copy, or its FieldSheet.tsx.

## Files
- src/modules/organiser/edit-in-place/draftModel.ts
- src/modules/organiser/edit-in-place/FieldSheet.tsx
- src/modules/organiser/edit-in-place/EditInPlaceLayer.tsx
- src/modules/organiser/page/index.tsx
- src/modules/organiser/page/useOwnPage.tsx
- src/pages/OrganiserProfile.tsx
- src/modules/organiser/edit-in-place/missingDetails.ts (new)
- src/modules/organiser/edit-in-place/PageCard.tsx (new)
- src/modules/organiser/edit-in-place/Meter.tsx (new)
Tests next to these are allowed. Another file is allowed only if the work cannot be done without it; say why in the PR body.

## What to build
1. CHECKLIST.md is the contract: journeys, data sources, rules 12-25, done sentences. Every one is required.
2. Save (the risky part). Today saveDrafts builds the whole stored form plus drafts, so it re-sends the cached page. One-tap Save must send ONLY the typed field. The RPC organiser_profile_update_p5_v1 leaves absent keys alone (`CONTINUE WHEN NOT (p_patch ? v_key)`). `socials` is replaced whole: for Website or Instagram read the current links from the server first, then send all of them with the one changed, so Facebook, Instagram and website are never blanked. p3/onboarding/pageApi.ts already sends partial patches: reuse that pattern. Update the "never a partial patch" comment at the top of draftModel.
3. One sheet: give the live FieldSheet a light option, dark stays the default. Card and field-link sheets are light; pencil sheets stay dark and keep Done then Save.
4. cardModel already accepts a custom prompted list: use it. Do not copy the list logic.
5. Read failure or page not public: no card. The row (job 2) opens /organisers/<page> at this card: the card must be reachable that way, and a card that arrives late is scrolled to after it renders.
6. The card goes on the public page slot and on the Organiser page editor. One-tap Save holds no draft, so it must never jump to the "Saved" screen. A save refreshes both page caches.
7. Saving the last needed field while only Website is left: the card stays with Website until you leave.
8. No feature flag, no database change, no new stored data.

## Tests required
- One-tap Save for each field sends exactly that key (socials: all current links plus the change).
- Two people save different fields one after the other from stale caches: both survive.
- Failed save keeps the typed text; photo uploaded but save fails: retry does not upload again.
- Card hidden when only Website is missing on arrival and when all filled.
- Old unsaved draft of the same field: typed value wins and the Save bar clears for it.
- Walk at 390x844 and 320 wide with no sideways spill.

## Prototype checklist
- [ ] Card heading "Complete your page", "N of 5 done", one bar segment per detail
- [ ] Organisation logo row and Add: opens the light photo sheet
- [ ] Year started row and Add: opens the light year sheet
- [ ] Website row ("Optional") and Add: opens the light website sheet
- [ ] About row ("Recommended") and Add: opens the light About sheet with the 150 counter
- [ ] Sheet Save: off while empty, saves only that field, closes only on success
- [ ] Sheet Cancel: closes, typed About text kept on reopening
- [ ] Save failure: error box shown, typed text kept
- [ ] "Your page is complete" after the last one, until you leave
- [ ] Same card on the Organiser page editor
End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, workflows, scripts/**, .env*. Do not restyle shared parts in edit-in-place: change only through a variant.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
