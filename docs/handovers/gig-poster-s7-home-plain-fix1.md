# Gig Poster S7 plain Home: review r1 fixes (PR #2650, flag off)

Done: findings 1-4, 6-10 and 12 per brief. History known from went OR loaded list; brand-new only when list loaded, no past, went 0/null; rate renders in the no-plan branch (.rt or .ratebox); Going hero prints date + venue from nextNight (no time); kick matches ticket hero; Open the night is a Link; empty .ratebox/.rt hidden; leftover-card CSS moved to theme/gigPoster.css (paused banner keeps var(--danger) border); one count source (list when loaded, <100, non-empty; else went); this-year hidden at 100 rows.
Deviation: count falls back to went when the list is loaded but empty (avoids "0 nights out" with went 5).
Verified: vitest src/modules/dancer-app/screens/home + tests/client/dancerAppReviewFixes.test.ts: 16 files, 720 tests passed. check:mojibake clean. tsc: 0 errors in touched files.
Not verified: browser walk 390x844 (planner runs it); PR body not edited (gh pr edit unavailable here).
