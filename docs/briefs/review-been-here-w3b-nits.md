# Brief: quick independent review of Website PR #2887 (been-here w3b nit fixes)

Repo: bachata-website. Review branch: claude/review-2887-r1. Review only, you change no product code.
Size: 1 file, 40 lines (docs/review/2887-r1.md)

Target: PR #2887, branch claude/been-here-w3b-nits, head 51c5b9ce366cca3e545559c42ecaad1788cb0337 (4 files, +27/-4). Spec: docs/briefs/been-here-w3b-fix-nits.md on branch brief/been-here-w3b-nits. Earlier review: docs/review/2886-r1.md on claude/review-2886-r1.

Check, with evidence (file:line), by reading `git diff origin/main...51c5b9ce`:
1. The "Couldn't save, try again" string renders exactly "Couldn’t save, try again" (U+2019) with no raw non-ASCII literal in source; run `npm run check:mojibake` if it exists.
2. no_organisers drops the night and goes to pick/none like night_not_open; no_phone and unknown reasons still show the retry line; both buttons stay usable.
3. The new sign-in test really exercises raffle_win_from_auth with the switch on (would it fail if the night were lost?).
4. Switch off: nothing changed. Run npx tsc --noEmit and npx vitest run src/pages src/modules/raffle-win; report counts.

Output docs/review/2887-r1.md ending with `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: FAIL`. Also a line `## Hard-tier: PASS` if nothing touches money, sign-in or saves beyond the above. End final commit subject with the worker-done ticket marker you are given.
