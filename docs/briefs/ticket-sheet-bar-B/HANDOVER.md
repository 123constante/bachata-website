# Handover: brief B (quick row wired + ticket sheet)

Done:
- BentoPage wiring (quick row, primary kind, no big button on ended, cancelled or paused nights under the flag).
- TicketPickerB1 sheet: backdrop, panel, handle, slide-up, and drag and backdrop close on the pick stage only.
- EventTicketsPage comment.
- P257 comment fixes (featureFlags 8-digit, CodeBoxes emptyDigits doc).
- Tests: picker +6, BentoPage row matrix +13.
- One /code-review round, medium. Fixed: pointercancel no longer closes the sheet; touch-action on the nav plus pointer capture once a drag starts; drag reset on stage change.
- Declined: the grid-shift claim (the row height is fixed). Paused-series row: kept as the brief specified, see INVENTORY GAPs.

PR #2561: I could not rename it or set the body. This worker's rules ban `gh api`, and gh porcelain is refused here. The final body, which passes both PR checks, is in `docs/briefs/ticket-sheet-bar-B/PR-BODY.md`. Title: `feat(event): one-button bar + ticket sheet behind VITE_ENABLE_EVENT_SHEET_BAR`. The PR was NOT marked ready.

tsc run on 333a900 (the code commit): 0 errors in branch files (whole project clean).
Lint chain: 32 of 36 green. The 4 red links name no branch files and are the same 4 as brief A.
Unit tests: only the event-page, tickets and matrix suites were run (71 files, 1411 pass). The full `test:unit` was not run locally; CI shards are the truth.

Not verified:
- 390x844 browser walk. Supabase and api.vercel.com cannot be reached from the sandbox (proxy CONNECT 502), so the SSR dev server errors and no preview URL could be read.
- Real iPhone keyboard pass.
- Real paid order with the flag on.
- PR checks on the new head.
- e2e (needs network).

Next: the orchestrator sets the PR title and body from PR-BODY.md, marks the PR ready, and does a phone walk on the preview with the flag env on.
