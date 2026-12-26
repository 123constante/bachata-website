# P760 web, step 1 of 2

Done: the Team sheet and the admin invite team list select `id, first_name` only; names come
from `withPublicNames`. Guard test in `src/lib/__tests__/dancerProfilePrivateColumns.test.tsx`.

tsc run on 9d1ffbb: 0 errors in branch files.
test:unit: 17 failures in 5 files (eventViewCompat, integrityCouldNotRun, latestEvents,
occurrenceProgram, publicEventPageLineup), the same count in those files on origin/main.

Not verified: signed-in screens against the live database; the admin invite screen in a browser.

Left: step 2 (database revoke of `surname` / `display_name`) in the admin repo, after this is live.

## PR not opened

The worker was told never to run `gh api`, and `gh pr create` is refused in cloud sessions.
Open it from `claude/p760-web` into `main`, titled
"fix(privacy): stop selecting dancer surname and display name directly (P760 step 1)",
with the body below (both body checks exit 0 on it). CI and the preview have not been seen.

---

## Summary
P760 step 1 of 2: the website no longer selects `dancer_profiles.surname` or `display_name`, so a later database change can revoke those columns. No screen change.

- Team sheet ("Who shows on your page") and the admin invite team list now select `id, first_name` and merge names with `withPublicNames`.
- Inventory: these two were the only reads naming either column (no embedded selects either).
- New guard test fails if any `dancer_profiles` select in `src` or `app` names them. It failed on the unfixed code, with the four new behaviour tests.
- One existing test changed: `teamVisibilitySheet.matrix` pinned the old select string, which this PR removes on purpose.
- A person who hides their surname now shows without it on both screens, as on the public page.

## Verified on real data
- Shapes surveyed: prod, read-only counts. 57 people on active team lists: 6 archived, 25 no surname, 17 with a display name, 0 hiding surname, 0 without first name. get_public_dancer_names_v1 returns 51 rows, which is every non-archived one.
- Checks run: tsc 0 errors; test:unit 44055 passed, 17 failed in 5 contract/integrity files that fail the same way on origin/main; knip, dancer-area-isolation, mojibake pass; browser walk of the Team sheet.
- NOT verified: the screens against the live database signed in; other CI job steps not listed above; no hidden-surname person exists on a team today, so that case is covered by tests only.

## Phone QA
- Sizes checked: 390x844, 360x640, 320x568
- Walked: Team sheet in a temporary local harness with faked Supabase answers (real component and default name read), names read working and failing; select was id,first_name and no sideways overflow.
- Not verified: admin invite screen not walked (data-only change, unit tested); the sheet inside the full organiser page (the phone suite renders "Page not found" for organiser pages in this sandbox); real phone.


🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDCJGUwyysS7ZpSkgt
