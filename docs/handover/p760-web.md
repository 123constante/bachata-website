# P760 web, step 1 of 2

Done: the Team sheet and the admin invite team list select `id, first_name` only; names come
from `withPublicNames`. Guard test in `src/lib/__tests__/dancerProfilePrivateColumns.test.tsx`.

tsc run on 9d1ffbb: 0 errors in branch files.
test:unit: 17 failures in 5 files (eventViewCompat, integrityCouldNotRun, latestEvents,
occurrenceProgram, publicEventPageLineup), the same count in those files on origin/main.

Not verified: signed-in screens against the live database; the admin invite screen in a browser.

Left: step 2 (database revoke of `surname` / `display_name`) in the admin repo, after this is live.
