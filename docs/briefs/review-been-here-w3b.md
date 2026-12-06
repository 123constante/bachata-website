# Brief: independent review of Website PR #2886 (been-here-before worker 3b, winner question screen)

Repo: bachata-website. Review branch: claude/review-2886-r1. Review only, you change no product code.
Size: 1 file, 80 lines (docs/review/2886-r1.md)

Target: PR #2886, branch claude/been-here-w3b-winner-question, head c4f6e58eeda16a0ce9b512da9c8de83d10f54d6f. Builder brief (the spec, read first): docs/briefs/been-here-w3b-winner-question.md on branch brief/been-here-w3b. RPC contract: admin migration 20261206003032_raffle_winner_been_before_v1 (applied; read it in repo 123constante/bachata-admin on main).

Check, with evidence (file:line):
1. Switch off (VITE_ENABLE_RAFFLE_BEEN_HERE_WINNER unset/false): sheet and page behave exactly as before; old tests untouched and passing; the new RPC is never called.
2. Switch on: "Yes, first time" calls raffle_win_lock_v2 with p_never_been true and no mark RPC; "No, I've been before" calls raffle_win_been_before_v1 with the right argument names (p_win_id, p_occurrence_id, p_organiser_ids) and handles every reason the RPC can return (compare with the migration), never locks, never loses her night or her typed/tapped answer on error; double tap sends one call; Back to dates saves nothing.
3. Two-organiser tick list: built from the RPC's `organisers`, none pre-ticked, Done disabled until a tick, only ticked ids sent.
4. Sign-in detour (raffle_win_from_auth) still reopens correctly; needsTick === false nights still go straight to lock.
5. Copy matches the brief exactly (heading, line, buttons, "Thanks, pick another night.", "Couldn't save, try again"), same size/colour buttons; no raw error text shown.
6. Tests meaningful (would fail if a rule were mutated); tsc and vitest counts in the handover are true (run them).

Output docs/review/2886-r1.md ending with a line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: FAIL`, then findings with severity. End final commit subject with the worker-done ticket marker you are given.
