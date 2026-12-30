# Brief: Partner step overlay + Dance partner row
Brief-version: 2
Branch: claude/party-tonight-partner
Lane: normal, Opus. Repo 123constante/bachata-website. One PR.
Size: 3 files, 600 lines
Design: docs/design/party-tonight/spec-partner.md (on this brief branch)

## Goal
A "Dance partner" row in app profile edit, opening the sign-up partner step on top of the page; that step becomes a reusable overlay the Tonight page will use next.

## What main lacks
- a partner step that opens on top of a screen and saves on its own -- grep: PartnerStepOverlay

## Files
- src/modules/dancer-app/screens/edit/EditScreen.tsx
- src/modules/dancer-app/screens/partner/PartnerStepOverlay.tsx (new)
- src/modules/dancer-app/screens/partner/__tests__/PartnerStepOverlay.test.tsx (new)

## What to build
Spec (frozen mockup, owner said "build this" 2026-12-30): `git show origin/brief/party-tonight-partner:docs/design/party-tonight/spec-partner.md` (every element's box, font, colour per state) and `.../mockup.md` (the HTML: exact CSS and copy). Build from these, not from this description. Match them at 390x844; nothing spills sideways at 320. Made-up data in the mockup is not data to ship.
1. New `screens/partner/PartnerStepOverlay.tsx`, default export, props `{ start: 'question' | 'sheet'; backLabel: string; onSaved: (looking: boolean) => void; onClose: () => void }`. It loads the signed-in dancer's own profile itself, shows `PosterPartner` then `PosterPartnerSheet` (screens/onboarding/PosterSteps.tsx, reuse, keep sign-up unchanged; draft helpers partnerDraftFrom / partnerDelta in modelV3.ts) and saves ONLY the partner fields through saveMyDancerProfile. No sends only looking_for_partner false. `start="sheet"` opens straight at the kind/role/years sheet; Close or back there calls onClose. It must be safe to lazy-load from the public site (import its own CSS; no dancer-app shell assumption).
2. Never answered (looking_for_partner null) is NOT No: nothing picked, Save off with its hint; picking No turns Save on and records false. Do not reuse partnerPosterBase, which treats false as unanswered. Saved kind/role/years show filled in when looking again, also after a No.
3. EditScreen: a "Dance partner" row (value: what they want, "Looking for a partner" when looking with no role or kind saved, "Not looking", or the empty value "Pick an answer" in placeholder style). It saves on its own (model on HideSurnameRow: save, then put(next)), and never sends, clears or reloads away the form's unsaved edits: draft and "Save changes" state survive the step and back, and a reload while the step is open.
4. Phone Back while the step is open lands on Edit profile (history handling), never on sign-up or Tonight. A reload there also lands on Edit profile.
5. Tests: each state above, the delta sent for No and for Yes, save failure keeps the picks and shows the message, double tap sends one save, unsaved edits survive.
PR body "## Verified on real data": 2026-12-30 prod shapes: 46 looking, 399 No, 35 visible lookers, 5 looking with no role.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: n/a because Edit profile already requires sign-in; the overlay renders nothing and calls onClose if there is no profile.
- No signal: the step stays open with its error message and the picks kept; load failure shows the standard error with retry. Tested.
- Reload or Back: lands on Edit profile with unsaved edits kept. Tested.
- Second save: double tap sends one save. Tested.
- Account type: only a dancer profile reaches Edit profile; a profile without the dancer role sees what Edit profile shows today.
- Off or not loaded: the row shows the standard loading state until the profile is read, never "Not looking". Tested.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
