# Review: website PR #2940 (P378 raffle lock key, P356 headliner photos)

Independent deep review. Read the builder brief and the full diff yourself. Run the new tests. Try to break it: wrong inputs, other spellings, concurrent writes, grants, existing rows, rollback. Write docs/review/2940-r1.md with a one-line verdict heading (PASS, PASS WITH NITS or BLOCK) and one-line finding headings, each with file:line. Do not edit the builder branch, merge, approve or apply. Stop after the push and report.

Builder brief: docs/briefs/BRIEF-organiser-lock-photos-p378-p356.md on brief/organiser-lock-photos. Branch claude/organiser-lock-photos. Check the photo read exposes nothing a signed-in organiser could not already see, and never blocks saving.
