# Ticket code step part 2 — handover (dt_a0ed57c35e45)

Status: DONE (build + tests + 390x844 walk). Branch `claude/ticket-code-step`.

## Needs owner / orchestrator
- **PR**: this worker is barred from `gh api`, so it could not open, edit or mark ready the PR. Use the body below as-is (both `check-pr-real-data-verified.mjs` and `check-pr-phone-qa.mjs` exit 0 on it), then mark it ready.
- Preview URL and PR check results: not readable here.
- tsc run on df27c01: 0 errors in branch files.

## PR body
Ticket code step, part 2 of 2 (brief `docs/briefs/ticket-code-step-w2.md` v2): the picker's code step behind a new switch `ticketCodeStep` (`VITE_ENABLE_TICKET_CODE_STEP`, **off**). Part 1 (`src/lib/codeStep.ts`) is on the same branch.

Switch on: a reload (or Back to tickets) + Continue reopens the code card with no second email and the countdown carrying on; plain lines for no signal / blocked provider / invite only / other send fault; on verify, wrong code = red + cleared (as today), rate limit = digits kept, connection or other fault = digits kept + "Try again"; 20 s timeouts; a sequence per call so late replies change nothing; timeout-then-429 opens the code card; a lost verify reply with a session for the typed email goes to payment once; phone Back on the email/code card shows the tickets, a second Back closes (one history entry for the card layer, consumed by every other way back). "Back to tickets" on the code card (mockup `.backt`). Switch off: unchanged, saved step never read or written.

Shared cause fixed in part 1's `isConnectionError`: supabase-js names a server 5xx `AuthRetryableFetchError` with that status (checked against supabase-js here), so a 500 read as "No connection". Now only status 0 / none is the connection.

Inventory: `docs/handovers/ticket-code-step-INVENTORY.md`.

## Verified on real data
- Shapes surveyed: prod `ticket_types` (read-only counts): on_sale 18 (17 paid, 1 free), draft 3, paused 7 (4 per-night); 0 on_sale types sold out (manual or capacity), so sold_out was walked from a prod-shaped fixture; all on_sale types are series-level (none per-night), 4 series carry them.
- Checks run: vitest `src/modules/tickets` + `src/lib/__tests__/codeStep.test.ts` (40 files, all green; new `ticketCodeStep.test.tsx` 31 cases); `tsc -p tsconfig.app.json` 0 errors in branch files; eslint on touched files: only the 2 pre-existing `set-state-in-effect` errors that main has; `npm run check:mojibake` clean; one /code-review round (low): no findings.
- NOT verified: full `npm run test:unit` (over 10 min in this sandbox, stopped); full `npm run lint` chain, `npm run build`, e2e; the real Supabase auth server's replies (walk used intercepted /auth/v1 replies shaped from supabase-js); admin repo not in this session (flow touches no admin table/RPC); a real Stripe hand-off; PR checks (worker cannot read them).

## Phone QA
- Sizes checked: 390x844 (Chromium, sheet flag `eventSheetBar` on, switch on, no horizontal scroll, sheet 390 wide).
- Walked: pick (paid, free, sold-out rows) > email offline ("No connection", email kept) > send > code card (60s, Change email, Back to tickets) > verify 500 ("Something went wrong", digits kept, Try again) > Try again > 403 ("That code is wrong or expired.", cleared) > phone Back (tickets, not closed) > reload + Continue (code card, countdown carried on, no second send) > Back to tickets link (not closed) > phone Back from pick (closed).
- Not verified: a real phone; iOS Safari history/bfcache; sheet flag off walked only in unit tests; per-night (one-night) types walked only in unit tests.

Coverage: states in inventory 11 (+6 brief extras) / states built 17 / states tested 17.

Head: df27c01. Preview: Vercel builds every push of `claude/ticket-code-step`; URL not readable from this worker (no gh api / Vercel token here).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEtVzmu1MXcQmZoypK
