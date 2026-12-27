# Handover: hunt-w3-nits-tickets

Done: brief item 3; items 1, 2, 4, 5 already on main. tsc run on fcf6625: 0 errors in branch files.

Left: open the PR (the worker had no allowed way: `gh api` banned by the task, `gh pr` refused in the sandbox). Preview URL not collected.

Next: open https://github.com/123constante/bachata-website/pull/new/claude/hunt-w3-nits-tickets and paste the body below.

---

## Summary
- "this night" becomes "this date" in three strings: the sold-out and sales-closed bottom bar (`ticketBars.ts`) and the `night_ended` checkout refusal (`ticketCheckoutModel.ts`). A festival day ticket is not a night.
- Brief items 1, 2, 4 and 5 (preview time limit, refusal wording, raffle "try again later", door sequence guard) were already on main and were skipped.
- No database change.

## Verified on real data
- Shapes surveyed: `ticket_types` on prod, read-only counts by kind, status, night, day and date range; day tickets exist (12 rows with a valid day, 7 on sale).
- Checks run: 3 assertions red on unfixed code, then `src/modules/tickets` 1224/1224; full unit run 44868 passed, 17 failed in 5 files that also fail 17 tests with main's ticket files (the 4 contract files reject the sandbox database key; `integrityCouldNotRun` not diagnosed); tsc 0 errors; knip, dancer-area isolation, mojibake, integrity pass.
- NOT verified: no browser walk; CI results; Vercel preview not opened.

## Phone QA
- Sizes checked: 390x844 and 320 NOT checked in a browser; each changed string is one character shorter than before.
- Walked: nothing, wording only, covered by unit tests.
- Not verified: the bottom bar and the refusal message on a phone.
