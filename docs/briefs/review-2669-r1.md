# REVIEW: website PR #2669 r1 (after-party box D1: Home tickets carry their night id)

Repo 123constante/bachata-website. Review branch `claude/review-2669-r1` from origin/main. Docs only: write `docs/review/2669-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 100 lines (the review doc).
Context: plumbing for the after-party box (next PR, D2). The box needs the night (occurrence id) of each Home ticket to call `get_party_box_v1`. Prod `my_ticket_order_qr_v1` already returns `occurrence_id` per ticket (admin migration 20261201121024_afterparty_box_v1, applied). No visible change; no flag needed.

## What to review
`git fetch origin claude/party-box-ticket-night && git diff origin/main...FETCH_HEAD` (4 files: src/modules/tickets/myTicketsModel.ts, src/modules/dancer-app/screens/tickets/useTicketCard.ts, two tests). Put the PR head sha in the doc as `head <sha>` (expected fcd2462).

Depth: QUICK (no save, no SQL). Check:
1. `parseOrderQr` never DROPS a row because of occurrence_id (missing / null / bad type = null, row kept). Existing drop rules unchanged.
2. `CardTicket` (useTicketCard) gets `occurrenceId` on BOTH paths: order poll (?o=, parseOrderQr) and the my-tickets list (MyTicket.occurrenceId). Find every builder of CardTicket / OrderQrTicket (grep) and say whether any path still leaves it undefined; say if that matters for D2.
3. No visible change on any screen (no render code touched).
4. Tests bite: run `npx vitest run src/modules/tickets src/modules/dancer-app/screens/tickets`; mutate (drop `occurrenceId: str(r.occurrence_id)`) and say if a test goes red.
5. `npx tsc --noEmit -p .` clean on the PR head.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`. Add `## Not verified` at the end.
