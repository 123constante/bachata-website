Branch: claude/teacher-r2-draw
Size: 14 files, 900 lines
Brief-version: 2

# Teacher journey release 2: Switch button, Switch sheet, Your areas

Owner approved the drawing at edbe58bb0 ("build this", 2026-12-29). Build the live app to match it exactly at 390x844.
Work on branch `claude/teacher-r2-draw` and push there. Draw PR #3876 is the PR for this job: update its title and body (PR template). Never run `gh api`.

## Source of truth
- `prototype/teacher-home/screens/{SwitchSheet,YourAreas,DancerBar}.tsx`, `parts.tsx`, `look.css`, `look-soft.css`.
- `prototype/teacher-home/spec/*.md`: exact boxes, fonts and colours for 18 cases. Build from these, not from this description.
  The row of pickers at the top of each case belongs to the prototype only. Do not build it.
- `prototype/teacher-home/BUILD-NOTES.md`.
- Release 1 is the pattern: screen files moved into `src/modules/areas/shared/screens` and `shared/look`.
  Move the screen files the same way (show-only; data and saves live in their own files). Do not rewrite them; small additions are allowed.

## Build
1. Switch button: face, area name (hidden on the dancer bar as drawn), "Switch", gold dot when answers are left.
   Dancer bar (`DancerAppShell`, poster look): red outline on the cream bar. Under 340px the "Dancer" label is hidden so the logo shows whole.
   Teacher and DJ bar (`RoleAreaFrame`): as drawn. The organiser area's own pill stays unchanged.
2. Switch sheet: the drawn sheet replaces the current sheet content everywhere the sheet opens (dancer, teacher, DJ, organiser).
   "You are here", "N things left", add rows, "See all your areas", loading and error states.
3. A person with several organiser pages gets one row per page, as today (production has accounts with 3 and 49 pages).
   The sheet must scroll, and every row stays reachable.
4. "Add" on Teacher or DJ opens the existing `DoYouSheet` (Yes / Skip for now) in the drawn look, from both the sheet and Your areas.
   It saves through the existing writers. The WhatsApp message for a new DJ or organiser stays as today: ask once their role or page exists. No database change.
   "Add" on Organiser behaves as today.
5. `/account/areas` (Your areas): as drawn, with no global site header and no header spacer. The footer stays. The area bar has the bell and Switch.
6. The one-time hint line on the dancer bar: keep today's behaviour and wording if main has one. If main has none, build the drawn one, shown once per browser.
7. No switch or flag is added. Flags that are on in production (`switchSheetV2`, `switchPillV2`, `switchPillAreas`) stay as they are.
8. Every line, badge, button and state on today's screens is kept, or listed in the PR body as removed by the drawing.

## What main lacks
- changed: red-outline Switch on the dancer bar -- grep: SwitcherGate in src/modules/dancer-app/shell/DancerAppShell.tsx
- changed: the drawn sheet -- grep: switch-sheet-v2 in src/components/account/profiles/SwitchSheetV2.tsx
- changed: the drawn Your areas -- grep: DoYouSheet in src/modules/areas/home/YourAreasPage.tsx

## Files
- `src/components/account/profiles/{ProfileSwitcher,SwitchSheetV2,SwitchPill}.tsx`
- `src/modules/areas/home/{YourAreasPage,DoYouSheet}.tsx`
- `src/modules/areas/shared/**`
- `src/modules/dancer-app/shell/{DancerAppShell,SwitcherGate}.tsx`
- `src/components/AppChrome.tsx`
- tests next to these, `perf-budgets.json` only if the budget asks

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: no Switch button; Your areas shows the signed-out card and returns to the same screen after sign-in.
- No signal: sheet and page show the error card with Try again; a failed Yes keeps the DoYouSheet open and says it did not save.
- Reload or Back: the sheet closes on Back as today; Your areas reloads from the database; unsaved form edits still ask Discard before leaving.
- Second save: tapping Yes twice saves once; adding a role already held opens that area.
- Account type: dancer only, dancer and teacher, all four, said no before, no dancer profile, several organiser pages.
- Off or not loaded: while sides or roles load, show the drawn loading state; if the lazy chunk fails, the bar still renders without the button.

## Checklist
Done when:
- Each of the 18 spec cases matches at 390x844, and nothing spills sideways at 320 wide.
- Tests cover: the rows for each account type, several organiser pages, Add opens Yes/Skip, leave guard, header off on `/account/areas`. Run each new test against main first; it must fail there.
- `npm run test:unit`, lint, typecheck and every CI step that applies to the PR pass before the last push.
- Keep the shared bundle rule in `DancerBell.tsx` and add nothing to the first load.
- PR body has the "Verified on real data" block with an honest "Not verified".
