Branch: claude/organiser-team-guards-a
Size: 5 files, 300 lines max

# Brief: organiser team-role guards A (P384 raffle series switch, P376 live ticket editor)
Brief-version: 2
Repo 123constante/bachata-website, base main. One PR, UI only, no DB change. Model: sonnet (builder). Everything behind ONE new switch `organiserTeamGuardsA` (env VITE_ENABLE_ORGANISER_TEAM_GUARDS_A, default OFF; copy the pattern of an existing flag in the flags file). Flag off = today's behaviour exactly.

## What main lacks
- P384: a manager sees the raffle series switch as usable (SeriesSwitchCard in src/modules/organiser/p3/events/raffle/RaffleParts.tsx, `disabled = locked || !read.canEdit || ...`) but the RPC organiser_raffle_series_set_v1 only allows role owner or admin, so the tap fails with "Could not change the raffle". raffleModel.ts parseRead does not read the `role` key the RPC already returns. -- grep: raffle-series-owner-only
- P376: src/modules/organiser/p3/tickets3/TicketEditor.tsx: a team member (not owner: `!canSetUpPayouts(role)`) on a LIVE event with payments off (`blockLive`, line ~214) sees Save ticket, which only answers PAY_BLOCK_LIVE "Connect payments first..." and they cannot connect. -- grep: t-pay-send

## What to build (flag on)
### P384
- raffleModel.ts: add `role: string | null` to RaffleRead, parsed from `o.role` (str()).
- RaffleParts.tsx SeriesSwitchCard: block when role is a known non-owner string ('manager' or 'contributor'). When blocked: switch `disabled`, and show under the existing hint `<p className="p3-note" data-testid="raffle-series-owner-only">Only an owner can switch this. Ask an owner.</p>`. role null/unknown/'owner'/'admin' = today's behaviour (do not newly block platform admins).
- Tests (new, must fail on unfixed code): manager sees disabled switch + note; owner unchanged; flag off unchanged; parseRead role.

### P376
- When flag on AND blockLive AND `!canSetUpPayouts(p.role)` (team member, new ticket, live event, payments off): the payments card shows title `Ask the owner to connect payments`, sub `Then you can sell this ticket. It takes them about 5 minutes.` (replaces the PAYOUTS_ASK_OWNER line for this case only), and a main button `Send them a message` (data-testid t-pay-send) that shares the text `Can you connect payments, so we can sell tickets for <series name>?` with navigator.share, falling back to navigator.clipboard.writeText then a short `Message copied` note (same fallback as defaultShare in src/modules/organiser/edit-in-place/TeamSheet.tsx; user cancelling the share sheet shows nothing). The `Save ticket` button is NOT rendered in this case (typed input stays on screen, nothing lost). Owner path, holdNew (draft) path and non-live path unchanged.
- Style: reuse existing tix3-pay-* / tix3-btn classes; no new CSS look. Mockup (read only, outside repo): C:/Users/ecual/.claude/plans/organiser-mockups/add-teampay.cjs; its copy strings are quoted above.
- Tests (new, fail on unfixed code): team member + live + payments off: no t-save, button present, share called with exact text (inject a share fn prop or stub navigator.share); share rejected (cancel) shows no error; no navigator.share -> clipboard + "Message copied"; owner same screen still has Connect + Save; flag off still shows Save + PAY_BLOCK_LIVE.

## Files
src/modules/organiser/p3/events/raffle/raffleModel.ts, RaffleParts.tsx, src/modules/organiser/p3/tickets3/TicketEditor.tsx, the flags file (one line), tests (new file or additions to existing raffle/tickets3 tests). Max 5 files.

## Do NOT touch
.github/**, .env*, any migration, copy.ts files, any file not listed, other flags.

## Done when
npm run typecheck + lint + the touched test files green; flag off proven by a test; PR body lists checks run and what was NOT verified; one push; last commit subject ends with the [worker-done ...] marker from your prompt.
