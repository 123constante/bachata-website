Branch: claude/gig-poster-s2-stubs-v2
Size: 3 files, 120 lines
Brief-version: 2
Model: sonnet
Lane: normal

# WEBSITE: Gig Poster part 1, slice S2 FIX -- PosterStubs must use the shared ticket status (review BLOCK on #2599)

Replaces PR #2599 (independent review BLOCK). Start FROM that PR's branch, not main:
`git fetch origin claude/gig-poster-s2-stubs && git checkout -b claude/gig-poster-s2-stubs-v2 origin/claude/gig-poster-s2-stubs`.
Original brief: issue #2597. Review: `git fetch origin claude/review-2599-r1 && git show FETCH_HEAD:docs/review/2599-r1.md`.
Read this brief with `git fetch origin brief/gig-poster-s2-stubs-v2 && git show FETCH_HEAD:docs/briefs/gig-poster-s2-stubs-v2.md`. NEVER run `gh api`.

## What main lacks
- A stub status computed by the shared rule (PosterStubs is not on main yet) -- grep: stubStatusAt

## Files
- `src/modules/dancer-app/screens/home/poster/PosterStubs.tsx` (new on main; start from the #2599 branch)
- `src/modules/dancer-app/screens/home/poster/posterStubs.css` (new on main; start from the #2599 branch)
- `src/modules/dancer-app/screens/home/poster/__tests__/PosterStubs.test.tsx` (new on main; start from the #2599 branch)

## Build
1. Delete the local `stubStatus`. Add `stubStatusAt(t, now?)` = `t.qrToken === null ? 'refunded' : ticketStatusAt({ date: t.eventDate, eventCancelled: t.eventCancelled, refunded: t.refunded, checkedIn: t.checkedIn }, now)` (import `ticketStatusAt` from `@/modules/tickets/ticketCardStatus`, same as `screens/tickets/TicketCard.tsx`). No second copy of the rule.
2. QR and door code shown ONLY when `ticketQrShown(status)` (valid). Remove the `|| status === 'used'` override: used, passed, event_cancelled, refunded show NO QR and NO door code (same as TicketCard).
3. Stamps: refunded = "Refunded" (as now, `.void`); used = "Used &middot; checked in" (`.used`, as now); event_cancelled = red stamp "Cancelled" + `.void` look; passed = ink stamp "Past" + `.used` look. Under the stamp, the line from `ticketStatusLine(status)` (shared copy), never new copy.
4. Pile: if ANY ticket is not valid, start FANNED (was: only refunded). Folded pile shows the first VALID ticket's QR and code.
5. Key stubs by `t.ticketId` (not index).
6. Tests (add rows to the table): cancelled night (no QR img, no code, "Cancelled"); past night (eventDate yesterday in London, no QR, "Past"); refunded:true WITH a qrToken still set (no QR, no code); 2 tickets with the refunded one FIRST (starts fanned, valid one shows its QR, refunded none); used shows no QR and no code. Pass a fixed `now` where the date matters. Keep every existing row green.

## INVENTORY.md / coverage
Coverage matrix = the table in the test file, one row per status x pile shape above plus the existing rows.

## Do not touch
TicketCard.tsx, TicketQrCode.tsx, ticketCardStatus.ts, calendar/*, dialog.tsx, supabase/**, workflows, scripts/**, .env*, any file not listed under Files. HTML entities in JSX.

## Done when
`npm run typecheck` green; `npx vitest run src/modules/dancer-app/screens/home/poster` green (paste output); PR opened on the Branch above, body from the PR template, says "Replaces #2599", "Not verified: browser walk (planner runs it)".
