# Review: organiser app screen match (website PR #3965)

Read-only review (screens). Do not change product code. Never run `gh api`.

## Scope
Branch `claude/organiser-app-match`, head `26f918c03eb1f53b5450d5bea78c898e2c2f7a6e`. `git diff origin/main...26f918c03eb1f53b5450d5bea78c898e2c2f7a6e -- src`.
Read `docs/handover/organiser-app-match.md` for what the job says it did. Its claims are not proof.

## Compare the screens yourself (METHOD step 9)
Run the app with your own faked data, Chromium 390x844. Shoot every main-state case in `prototype/organiser-app/cases.json`, lay each beside `prototype/organiser-app/spec/<case>.png`, and run a screenshot diff. Open the pictures and look. Also 320 wide: no sideways spill.

For each of the 19 "differs" rows say: acceptable (kept on purpose, or fake data) or must fix. Kept on purpose: first names only, money rows showing dates, the rows "Orders and all ticket settings", "Account", "Invites and recent changes", refund panels for past cancelled nights, a font a pixel or two wider.
Judge these with care: events-first-live (lands on the new event screen), draft-live (row shows a date, drawn "Live"), switch, team-add, money-error and events-error (no Money for the owner: true on main too?). Report any visible difference the handover calls "matches".

## Look hardest at
- `p3/app/orgApp.css`: does any rule leak outside the organiser app, or show the tab bar over the event editor.
- `p3/app/parts.tsx`: the new-event words (matched by text): reload, Back, a failed create, showing twice.
- `p3/app/OrgRefundsScreen.tsx` and `OrgEventScreen.tsx`: refund and decline messages still tell the truth on success, partial failure and lost reply.

## Rules
A finding that blocks needs proof from current code or a command you ran. Small nits are a follow-up, not a block. The manager seeing Money in the first loading bar is known: not a block.

## Deliverable
Write `docs/review/3965-r1.md` on your branch. It must contain a line `Verdict: PASS`, `Verdict: PASS WITH NITS` or `Verdict: BLOCK`, the reviewed head sha, and one line per case (matches / acceptable / must fix).

Review-of: #3965
