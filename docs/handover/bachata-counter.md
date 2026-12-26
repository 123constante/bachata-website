# Handover: bachata counter (branch claude/bachata-counter)

**Done:** everything in the brief is built, tested and walked at phone sizes. Inventory: 38 of 38 (docs/briefs/bachata-counter/INVENTORY.md).

**Left:**
1. Open the PR. This session could not: `gh pr` is refused in cloud sessions and the task forbids `gh api`. Title: "Bachata counter page at /bachata-counter". Body, ready to paste and already passing both PR-body checks: docs/handover/bachata-counter-pr-body.md.
2. Add the Vercel preview URL to that body (needs owner: api.vercel.com is blocked by this session's network settings).
3. Owner: upload the two mp3 files to the media bucket and allow the site in its CORS rule.

**Notes:** tsc run on 8216b6f: 0 errors in branch files (only docs changed after it). The git hooks did not run here because they are not marked executable; the checks were run by hand. CI per job: not seen.
