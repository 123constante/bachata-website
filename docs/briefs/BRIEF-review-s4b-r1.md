# Review website S4b, head b8e4247aa3e324ea5423c787af3e6b8eec8c6658

Size: 1 files, 100 lines. Review only. No code changes, no PR.

## What main lacks
An independent review of branch claude/dancer-rate-home-s4b (against main). The builder's brief is
`git show origin/brief/dancer-rate-home-s4b:docs/briefs/BRIEF-dancer-rate-home-s4b.md`. This change touches a save
(held level votes), so review it deeply: walk every item under "What can go wrong" and mutate the code to see that a
test fails. Check in particular:
- LevelVote: holding, replaying and clearing; account switch while a vote is in flight; anonymous or no user; the
  held answer must be sent once after the profile is completed, never lost and never sent for another person.
- Switch off: screens and saves exactly as on main (PartyWeekPicker and PosterHomePlain included).
- Home card: never together with "Rate last night"; not while loading or on a load error.
- Wording and button match the brief exactly.

## Files
Write `docs/review/s4b-r1.md`. First line `# Review S4b r1, head b8e4247aa3e324ea5423c787af3e6b8eec8c6658`, then a
line `head b8e4247aa3e324ea5423c787af3e6b8eec8c6658`, then separate heading lines `## Verdict: PASS` (or
`## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`) and `## Hard-tier: PASS` (or `## Hard-tier: FAIL`), then findings,
then "Not verified".
