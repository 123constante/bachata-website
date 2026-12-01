# REVIEW: website PR #2668 r1 (after-party box D3: chat people line names the date)

Repo 123constante/bachata-website. Review branch `claude/review-2668-r1` from origin/main. Docs only: write `docs/review/2668-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Context: the after-party chat can now open EARLY (7 joins, possibly days before the night). The people strip and sheet said "N here tonight" always. New rule: night is today (London) = "N here tonight"; night in the future = "N in for <Weekday D Month>"; night in the past = "N in for last night". Party chat is live behind its own flag.

## What to review
`git fetch origin claude/party-people-date && git diff origin/main...FETCH_HEAD` (3 files under src/modules/dancer-app/screens/partychat/). Put the PR head sha in the doc as `head <sha>` (expected 639ef3a).

Depth: QUICK (copy + one pure function, no save). Check:
1. `peopleLine` uses London dates (`londonTodayKey`), not the browser clock/UTC; date words are full weekday + day + month (British, e.g. "Wednesday 2 December").
2. Past branch: is "last night" only ever shown the day after? Check when a chat closes (`closes_at`, chat state) in the code and say whether a chat can be read 2+ days after its night; if yes, say what it shows (nit, not block, unless it is common).
3. `chat?.party_date` is the field the chat RPC really returns (check usePartyChat / types); null fallback = "here tonight".
4. Nothing else in PartyChatScreen changes behaviour; no raw Unicode punctuation in JSX (`npm run check:mojibake`).
5. Tests: `npx vitest run src/modules/dancer-app/screens/partychat`; mutate (swap `>` to `<` in peopleLine) and say if a test goes red. Note: the strip test computes today at run time; say if it can flake around London midnight.
6. `npx tsc --noEmit -p .` clean on the PR head.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`. Add `## Not verified` at the end.
