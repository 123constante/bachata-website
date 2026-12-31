Brief-version: 2
Branch: claude/organiser-app
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 15 files, 1500 lines
Design: the frozen mockup on this branch, prototype/organiser-app/app.html; spec per case in prototype/organiser-app/spec/*.md and *.png (case list in cases.json). Build from the spec, never from a description.

# Organiser app, job B of 2: Money, Refunds, More, Team, then finish job A

Owner approved the whole app drawing. No feature switch; undo = revert the PR. No database change here. Read prototype/organiser-app/FEATURE.md, code-map.md, docs/briefs/BRIEF-organiser-app-a.md (on branch brief/organiser-app; its Rules and Six situations apply here too) and docs/handover/organiser-app-a.md (what job A did and left open).

## What main lacks
- an Events / Money / More bar (job A adds it on this branch; main has none) -- grep: OrgAppBar

## Files
- src/modules/organiser/p3/app/ (new Money, Refunds, More and Team screens; job A's screens for fixes)
- src/modules/organiser/p3/shell/P3Routes.tsx
- src/modules/organiser/p3/shell/paths.ts
- src/modules/organiser/p3/data/
- src/modules/organiser/p3/r4/ (only what these screens replace or need exported)

Tests and e2e specs that assert the old screens: change them and name each in the PR body. Do not touch p3/v2/ (editor) or p3/new/.

## Done when
1. Money tab matches cases money, money-none, money-error. Owner only. Per FEATURE.md D3, D4, D14: nights with ticket sales, upcoming first, no all-events total.
2. Refunds screen matches refunds, refunds-confirm-refund, refunds-confirm-decline, refunds-empty. Uses today's refund commands; the words are Refund / Decline; buttons off while sending. The bell and Money open this screen (job A left the bell on the tickets screen).
3. More matches more, more-manager, more-error. Every row opens today's real screen or action.
4. Team matches team, team-add, team-add-picked, team-manager, using today's team commands and door link. Typed input is kept on any error.
5. Job A's open items: walk EVERY case in cases.json side by side with the built screen at 390x844 (and nothing sideways at 320), with no match flags set, and fix each difference. Includes: the "Settings" link above the Events card and the Switch button drawn as a person icon.
6. New server keys, exact shapes from the server migration (bachata-admin branch claude/organiser-app-read, supabase/migrations/20270328101024_organiser_app_reads.sql, if readable; else from the brief on that repo's brief/organiser-app-read): check job A's assumed shapes and fix them in data/home.ts with a unit test. Absent keys = behaves as today.
7. Delete Home/Events/Tickets components that are no longer routed, with their tests, only where nothing else imports them.
8. npm run build, full npm run test:unit, typecheck, lint, npm run test:e2e and the whole P3 e2e list. Report any failure that also fails on clean main.
9. Read-only shape survey on prod (counts only, no personal data) if the Supabase tool is available; else say Not verified.
10. Draft PR (do not merge): body from the template, what is wired, what is not, the six situations, a tap table for the whole app (button | destination | new/OLD), and docs/handover/organiser-app-b.md.

## Six situations
- Signed out: sign-in guard, returns to the same address.
- No signal: standard load-error state with Try again; nothing is changed, typed input kept.
- Reload or Back: same screen from its address; Back goes to the previous screen.
- Second save: Refund, Decline and Add to team buttons are off while sending; no double command.
- Account type: owner sees all; manager has no Money or Refunds and no money totals; contributor sees an empty state saying ask the owner.
- Off or not loaded: loading state, never blank; new server keys absent = behaves as today.
