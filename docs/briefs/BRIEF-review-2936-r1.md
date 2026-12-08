# BRIEF: deep review of website PR #2936 (rate events list, S4a)

Brief-version: 2
Size: 1 files, 120 lines
Repo: bachata-website. Review only: change no code, do not merge or approve. Stop after the push.

PR head: `c3af27dbf355813784cff82becb4406deada0f29` (branch claude/dancer-rate-list-s4a, base main).
The builder's brief is `docs/briefs/BRIEF-dancer-rate-list-s4a.md` on branch `brief/dancer-rate-list-s4a`. It holds the
required behaviour, the exact look and the ten save-failure cases. Judge the code against it.

## Why deep
It writes ratings (`rate_series_level_p5_v1`) and holds answers on the phone for later sending.

## Check
1. Each of the ten save-failure cases: is the behaviour right in the CODE, and does a test fail if the guard is
   removed? Mutate the guard and run the test; say which guards are unprotected.
2. Case 4 (account switch mid-save): the builder says the test does not truly switch the user. Write a throwaway test
   that does, and report the real behaviour.
3. Interaction with `heldRatings.ts` and `useSeriesLevelRating.ts` from main: can a held answer be sent for the wrong
   person, overwrite a newer saved level, or leave the old one-hour pending slot filled?
4. Switch off: Nights renders and queries exactly as on main.
5. Data: the 7 London days before today (check DST edges), "Show more" up to 4 weeks without repeats, home city only,
   cancelled dropped, one row per series, non-public series left out, 200-id limit. Read the production function
   definitions with SELECT only.
6. "Where it shows": the three cases, and no flash of the list while nights load.
7. CSS values and copy against the brief. No raw curly punctuation under `src/modules/dancer-app`.

Run the new test file, the nights tests, `tests/client/dancerAppReviewFixes.test.ts`, check:mojibake and
check:dancer-area-isolation.

## Output
`docs/review/2936-r1.md` on branch `claude/review-2936-r1`, no PR. First lines exactly:

    # Review PR #2936 r1, head c3af27dbf355813784cff82becb4406deada0f29

    head c3af27dbf355813784cff82becb4406deada0f29

Then two headings, each on its own line: `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`,
and `## Hard-tier: PASS` or `## Hard-tier: FAIL`. Then findings with file:line, blocking ones first (B1...), nits
(N1...), and what was not verified.

## What main lacks
Main has no rate events list on Nights. PR #2936 adds it behind a switch that is off.

## Files
- docs/review/2936-r1.md
