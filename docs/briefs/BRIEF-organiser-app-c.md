Brief-version: 2
Branch: claude/organiser-app
Fix-of: #3950
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 20 files, 600 lines (deleting dead files not counted)
Design: the frozen mockup on this branch, prototype/organiser-app/app.html; spec per case in prototype/organiser-app/spec/*.md and *.png (case list in cases.json). Build from the spec, never from a description.

# Organiser app, job C: review fixes, the side-by-side walk, the test runs

PR #3950 is open. Independent review: PASS WITH NITS. Read docs/handover/organiser-app-a.md and organiser-app-b.md, and docs/briefs/BRIEF-organiser-app-b.md on branch brief/organiser-app (its six situations apply here too). No database change. No feature switch.

Do not run `gh api`. To read another branch use `git fetch origin <branch> && git show FETCH_HEAD:<path>`. Push early and often.

## What main lacks
- an Events / Money / More bar (this branch adds it) -- grep: OrgAppBar

## Server facts (checked on production 2026-12-31, the new keys are LIVE)
- organiser_home_v1: each next_dates row has end_date; series.home_cancelled_nights is an array of the same row shape, lifecycle_status 'cancelled'. Both lists take occurrence_date >= today - (last programme day offset), limit 3. So a RUNNING multi-day festival is listed with a PAST start date. upcoming_count counts the same window.
- The shapes job A assumed match. Add a unit test for them in data/home.ts.

## Fixes (each with a test that fails before the fix)
1. p3/app/OrgEventScreen.tsx ~58-63: a running festival that is cancelled shows "No dates coming up" and no refund block. Pick the night from homeNights[0] (not over, cancelled included), else the first date >= today.
2. organiser/tickets/ticketModel.ts eventStartOf: a start before now returns null (a running one-off festival must not prefill "Sales close: Event start" in the past).
3. p3/tickets/model.ts eventDateLine: a running festival says "On now", never "Next: <past date>"; otherwise skip past dates.
4. lib/accountRouting.ts ~586 and organiser/shared/homeModel.ts ~102: on tonight = occurrence_date <= today and (end_date or occurrence_date) >= today.
5. p3/app/OrgMoneyScreen.tsx ~60 and p3/dash/pastNights.ts: a night is past only after its end_date.
6. p3/app/OrgEventScreen.tsx ~221 (stop sales): when a reply is lost, do not say "Nothing was changed"; say "We could not tell if sales stopped. Check the list."

## Done when
1. The six fixes above.
2. Walk EVERY case in cases.json side by side with the built screen at 390x844 (and nothing sideways at 320), with no match flags set, and fix each visible difference. Nothing was looked at in a browser in job B. Includes the "Settings" link above the Events card and the Switch button drawn as a person icon. Name every case walked and every difference left.
3. npm run build, npm run lint, full npm run test:unit, npm run test:e2e and npm run test:e2e:p3. Report failures that also fail on clean main.
4. Delete the unrouted files listed in the job B handover item 7, only where nothing else imports them. Last; skip if time runs short and say so.
5. Update the PR #3950 body if you can without `gh api`; else put the final body in docs/handover/organiser-app-c.md.

## Six situations
- Signed out: sign-in guard, returns to the same address.
- No signal: standard load-error state with Try again; nothing is changed, typed input kept.
- Reload or Back: same screen from its address; Back goes to the previous screen.
- Second save: Refund, Decline, Stop sales and Add to team buttons are off while sending; no double command.
- Account type: owner sees all; manager has no Money or Refunds and no money totals; contributor sees an empty state saying ask the owner.
- Off or not loaded: loading state, never blank; new server keys absent = behaves as today.
