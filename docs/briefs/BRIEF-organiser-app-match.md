# WEBSITE: organiser app screen match (METHOD step 9)

Brief-version: 2
Size: 12 files, 500 lines

Branch: `claude/organiser-app-match` from `main` (3236f683, the release of PR #3950). One PR. No database change. No feature switch.

Never run `gh api`. Read this brief with `git fetch origin brief/organiser-app-match && git show FETCH_HEAD:docs/briefs/BRIEF-organiser-app-match.md`.

## What main lacks
- changes: the released organiser app screens match the drawing at 390x844 (known differences listed in docs/handover/organiser-app-d.md) -- #3950

## Files
src/modules/organiser/p3/app/OrgEventScreen.tsx
src/modules/organiser/p3/app/OrgEventsScreen.tsx
src/modules/organiser/p3/app/OrgDraftScreen.tsx
src/modules/organiser/p3/app/OrgAddScreen.tsx
src/modules/organiser/p3/app/OrgMoneyScreen.tsx
src/modules/organiser/p3/app/OrgMoreScreen.tsx
src/modules/organiser/p3/app/OrgRefundsScreen.tsx
src/modules/organiser/p3/app/OrgSwitchPanel.tsx
src/modules/organiser/p3/app/OrgTeamScreen.tsx
src/modules/organiser/p3/app/parts.tsx
src/modules/organiser/p3/app/orgApp.css
docs/handover/organiser-app-match.md

## Job
1. Run the app with faked data in production shapes, Chromium at 390x844. Capture every MAIN-state case of `prototype/organiser-app/cases.json`.
2. Compare each shot side by side with `prototype/organiser-app/spec/<case>.png`, plus a screenshot diff. Build looks from `spec/<case>.md` (exact CSS, sizes, text), never from a description.
3. Fix every visible difference, including those listed under "Differences still visible" in `docs/handover/organiser-app-d.md`: the bar about 6px higher than drawn, chevrons larger, "2 things left" where the panel is drawn "2 answers left", the live strip words "Your event is live.", Money shown to a manager while loading.
4. Main states only. Error, loading and offline states use the standard design: leave their look alone (the manager loading bar above is the one exception).
5. Check 320 wide: nothing spills sideways.

## Keep as they are (deliberate, not differences)
First names only; money rows showing dates; the extra rows "Orders and all ticket settings", "Account", "Invites and recent changes"; the two refund panels for past cancelled nights; rows left out by the rules in the job D handover.

## Limits
Look and words only. No change to reads, saves, refunds, permissions or routes. If a screen cannot match without one, leave it and write it in the handover. A shared component outside the file list: override inside the organiser app, or write it in the handover. Changed words: update the tests that pin them. Do not commit screenshots or the capture harness.

## Six situations (no behaviour change; confirm each still holds)
- Signed out: organiser screens still send to sign-in.
- No signal: each read still shows an error with retry.
- Reload or Back: unchanged; screens rebuild from the server.
- Second save: refund and put-live buttons still lock after the first tap.
- Account type: owner sees refunds and money; a manager sees no money, including while loading.
- Off or not loaded: loading shows the three-word bar; a failed read never shows a false "none".

## Done when
Every main-state case matches, organiser unit tests are green, typecheck with `npx react-router typegen && npx tsc --noEmit -p tsconfig.app.json` is clean, build and lint have no new failure, and `docs/handover/organiser-app-match.md` has one line per case (matches / differs and why), then Verified and Not verified. PR body from the template.
