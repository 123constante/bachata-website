# BRIEF: independent review r2 of website PR #2933

Brief-version: 2
Size: 1 files, 60 lines
Repo: bachata-website. Review only: change no code, do not merge or approve. Stop after the push and report.

## What main lacks
- extends: no review of the head that includes the account-switch fix. -- #2933

## Files
1. NEW `docs/review/2933-r2.md` on your own branch `claude/review-2933-r2`

## Scope
Branch `claude/dancer-held-ratings-s3`, head 0161a209a8276fb4d12dc42aa3415c17becff104, against origin/main. This is a
save path, so review deeply: the whole PR, with most care on commit 0161a209a (held ratings must never be sent under
another account; the same person must never double send or lose an unsent or newer entry; switch off = today).
Think through: sign-out then sign-in of the same or another account while a send is pending; the profile query for the
new person; StrictMode; blocked storage; a send that fails. Say whether each new test would fail without the line it
guards. Run the touched test file and `npm run typecheck`.
An earlier review (`claude/review-2933-r1`, docs/review/2933-r1.md) left nits N1 and N3 to N5 open on purpose.

## Report format (a script reads it, follow exactly)
The doc must contain exactly one heading line that is one of:
`## Verdict: PASS`, `## Verdict: PASS WITH NITS`, `## Verdict: BLOCK`
and one line of its own reading exactly `head 0161a209a8276fb4d12dc42aa3415c17becff104`.
Write the word "Verdict" nowhere else in the doc. Commit message ends with the dispatch ticket's done marker.
