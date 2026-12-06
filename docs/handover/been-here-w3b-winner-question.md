# Handover: been-here-before w3b, winner question screen (website, switch off)

Branch `claude/been-here-w3b-winner-question`. Brief: `brief/been-here-w3b:docs/briefs/been-here-w3b-winner-question.md`.

## Done
- `src/lib/featureFlags.ts`: `raffleBeenHereWinner` (`VITE_ENABLE_RAFFLE_BEEN_HERE_WINNER === 'true'`), default off.
- `src/modules/raffle-win/model.ts`: `parseBeenBefore` (RPC answer -> marked / which / drop / cancel / error), `BEEN_THANKS`.
- `src/modules/raffle-win/screens/HonestySheet.tsx`: question layout (only when switch on, needsTick, and both handlers passed); old tick sheet untouched. New sheets portalled to body (`toBody`).
- `src/modules/raffle-win/screens/BeenBeforeTickList.tsx`: "Which have you been to?" list.
- `src/pages/RaffleWin.tsx`: firstTime (lock, p_never_been true), beenBefore(ids), busy guard via ref, Back to dates keeps the selection.
- `scripts/lint-runtime-architecture.mjs`: allow-list the RPC boundary parser + its two specs for the `organiser_id` key.
- Tests: 14 new cases in `src/pages/__tests__/RaffleWin.beenTo.test.tsx` (switch off path included), `src/modules/raffle-win/__tests__/beenBeforeModel.test.ts`.

## Facts found
- Prod: `raffle_win_been_before_v1(p_win_id uuid, p_occurrence_id uuid, p_organiser_ids uuid[])` is already applied; reasons match the brief.
- Sign-in detour: the sheet is only reachable signed in (GateScreen comes first), and `raffle_win_from_auth` still returns to the pick step as before; nothing changed there, so no regression and no night to keep across it.
- The OLD tick sheet has the same pre-existing `fixed`-under-`.route-shell filter` problem (sheet pinned to the shell, can be below the fold). Not fixed (switch-off path must stay identical). Fix later by portalling it too.
- "Thanks, pick another night." uses the existing bannerText slot, which renders as a red warning box.

## Checks
- tsc run on 2998e2e: 0 errors in branch files (0 errors overall).
- vitest src/pages + src/modules/raffle-win: 75 files, 1260 tests pass.
- lint chain: lint:architecture back to main's baseline 16; onboarding-write-doors, no-social-word, rpc-typing red on main already (no branch files).
- Walk 390x844 (Playwright, mocked RPCs): one organiser, two organisers, error+retry, no organiser name. No page errors, no horizontal scroll.

## Not verified / needs owner
- PR not opened: this worker is barred from `gh api` and gh porcelain is refused here. Needs owner/orchestrator: open the PR from this branch with the body below.
- Preview URL: Vercel API unreachable from this sandbox (proxy); needs owner: read it from the Vercel bot on the PR.
- CI jobs per PR: not observed. /code-review skill not run (self-review only).
- Real phone; real-link click against prod (never called the writing RPC).

## Next steps
- Open PR, confirm checks, turn the switch on in a preview, phone-test.
- Optional: calmer style for the thanks line; portal the old tick sheet.

## PR body (checked: both PR-body scripts exit 0)
Winner "been here before?" question on `/raffle/win/:token` (brief `docs/briefs/been-here-w3b-winner-question.md`, branch `brief/been-here-w3b`). Behind the new switch `raffleBeenHereWinner` (`VITE_ENABLE_RAFFLE_BEEN_HERE_WINNER=true`), default OFF; OFF = today's tick sheet, unchanged.

- Switch ON, night needs the honesty answer: the sheet asks "Is this your first time at a {organiser} event?" (no name: "Been to this event before?"), "This night is only for new people.", two equal buttons, "Back to dates" text link.
- "Yes, first time" -> today's lock path with `p_never_been: true`.
- "No, I've been before" -> `raffle_win_been_before_v1` (night, null ids). ok: night removed, "Thanks, pick another night." on the pick list (or none screen). organisers_required: "Which have you been to?" tick list, Done sends only ticked ids. not_found/not_claimable: cancel screen. night_not_open/bad_organisers: night dropped + night-not-open banner. Error/throw: "Couldn't save, try again", buttons stay usable. One call per tap (busy guard).
- New sheets are portalled to `<body>` (PageTransition's `filter` on `.route-shell` otherwise pins a `fixed` sheet below the fold; seen in the walk).

Handover: `docs/handover/been-here-w3b-winner-question.md`.

## Verified on real data
- Shapes surveyed: prod (read-only) `raffle_win_been_before_v1` exists with args `p_win_id uuid, p_occurrence_id uuid, p_organiser_ids uuid[]`; its reason set is exactly bad_organisers, night_not_open, no_organisers, no_phone, not_claimable, not_found, organisers_required, and it answers with an `organiser_id` key: all handled by `parseBeenBefore` (model test covers each).
- Checks run: `npx tsc --noEmit -p .` 0 errors; `npx vitest run src/pages src/modules/raffle-win` 75 files / 1260 tests pass (existing tests untouched and green, 14 new page tests + model table); `npm run check:mojibake` clean; `npm run lint:architecture` back to the main baseline (16, none in branch files); `npm run lint` other red links (onboarding-write-doors, no-social-word, rpc-typing) are pre-existing on main and touch no branch file.
- NOT verified: no real winner link was clicked against prod (the RPC writes a been-before mark; never called); counts of one- vs two-organiser raffle nights not surveyed; PR CI jobs not observed from this session.
## Phone QA
- Sizes checked: 390x844 (Playwright, Chromium, flag on, RPCs mocked at the network).
- Walked: question with organiser name and without; busy spinner on the tapped answer with both dimmed; one organiser -> thanks line on the pick list; two organisers -> tick list, Done disabled, tick, Done -> thanks; RPC 500 -> retry line, second tap succeeds; no horizontal scroll (scrollWidth 390); no page errors.
- Not verified: real phone; the "Yes, first time" -> share step on screen (unit-tested only); the thanks line uses the existing banner slot, which is styled as a red warning box (brief said reuse that slot; owner may want a calmer style).
