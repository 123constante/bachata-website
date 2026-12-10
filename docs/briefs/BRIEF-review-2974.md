# BRIEF: independent DEEP review of PR #2974 (organiser S2.6 draft sync fixes)

Read-only review. You never edit app code, never merge, never approve. Output one file only.

Branch for your output: `claude/review-2974-r1`. File: `docs/review/2974-r1.md`. It must contain a line `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: FAIL`, and the token `head <sha>` with the PR head sha you reviewed (fetch `claude/organiser-s2-6-draft-sync-fixes`; `git rev-parse FETCH_HEAD`).

Deep tier (saves logic). Read first: brief `docs/briefs/BRIEF-organiser-s2-6-draft-sync-fixes.md` (branch `brief/organiser-s2-6-draft-sync-fixes`), the earlier review `docs/review/2964-r1.md` (branch `claude/review-2964-r1`), then the diff `git diff origin/main...FETCH_HEAD` (3 files).

Check, with evidence (file:line), and try to break each:
1. B3: how many `series.upsert` commands can one organiser send in one session now? Count worst case (typing 10 minutes, sheets opened, tab hidden many times, Save). Is visibilitychange hidden spam possible (phone app switching) and does it still reach the 100/day cap? Is a flush on unmount safe when unmount comes from Save success or Cancel (no double write, no write after delete)?
2. S1: after a lost reply the next send always goes. Any path where fieldsSent stays wrong?
3. S2: the wait loop: can it hang forever (a sync that never settles)? Can Save run twice?
4. S3: key left out when city emptied: does the server then keep the old city when the person cleared it on purpose? Say what the person sees.
5. S4: read the claim about `city_follows_venue` (prod function `apply_aggregate_write_p5` lines 778-806, read-only `node ~/.claude/bin/prod-sql.mjs --read`). Is it right? The worker says Save's own create step has the same problem on the main path: is that true, and does it hit real organisers today (prod rows with city and no venue)? Say how big it is.
6. Switch OFF: byte-identical behaviour to main (no sync, no listeners added).
7. Tests: are the 7 "failed on main" tests real? Any mutation that survives? Typed input never lost on a refusal.
8. Scope: 3 files, +290 -21.

Do not run the whole test suite on this PC; use `node C:/Users/ecual/.claude/bin/dell-run.mjs website <sha> -- npx vitest run src/modules/organiser/p3/new` only if you can; else say not run. Findings: Blocking (must fix before merge), Nits, Not reviewed. Plain words.
