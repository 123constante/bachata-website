# Handover: refusal words (dispatch dt_418ba2f45774)

Done: code, tests and a phone walk on `claude/refusal-words` (code commit 42f4b44).
Left: open the PR. `gh pr create` is refused (HTTP 403, no GraphQL) and the task forbids `gh api`.
Next: open a PR from `claude/refusal-words` to `main` with the body below.

tsc run on 42f4b44: 0 errors in branch files.
Failing unit tests (17, not re-run on main): accountDeletion, eventViewCompat, latestEvents, occurrenceProgram and publicEventPageLineup contract tests, and integrityCouldNotRun.

## PR title
fix(organiser): plain words for the new server refusals

## PR body
## Summary
Plain words for the new server refusals (brief `docs/briefs/refusal-words.md`, admin #3989 / #3990). Words only: no layout change, no switch.
- `not_owner_or_admin` (discount codes): only the owner can make or change one; anyone managing can still switch one off. `not_authorised` no longer says a manager can make codes.
- `person_opted_out`: own line on the public team hide sheet and the team switches.
- `show_email_publicly_owner_only`: the organiser profile save now names the public email switch.

Build rules: 5 (grep of callers and copy; `promo.matrix`, `promoRefusals`, `teamHide.matrix`, `r4TeamR2.matrix`, `draftModel` tests). Rules 1-4, 6, 7: n/a (no save, data, state or guard change). The pinned literal copy and key lists in two tests changed because the words and keys changed on purpose.

## Verified on real data
- Shapes surveyed: prod function bodies read (SELECT on pg_proc, 5 functions): only organiser_team_set_switches_v1 raises a new code today (person_opted_out). Code strings checked against admin migrations 20270328103135 and 20270328103138.
- Checks run: test:unit (50451 passed, 17 failed in contract and container-tool tests this change does not touch), check-knip, dancer-area isolation, check:mojibake, tsc 0 errors.
- NOT verified: the codes against a live server; the failing unit tests were not re-run on main; no independent review.

## Phone QA
- Sizes checked: 390x844 and 320x568
- Walked: Tickets, ticket editor, Promo codes, switch a code on with a mocked not_owner_or_admin reply: the line fits, nothing spills sideways.
- Not verified: the team and profile save lines on screen (unit tests only); dark mode; a real phone.
