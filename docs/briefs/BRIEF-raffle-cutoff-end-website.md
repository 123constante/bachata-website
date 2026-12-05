# BRIEF: organiser raffle sheet shows the real close time (event end); no client rule

Size: 3 files, 120 lines (raffleModel.ts, raffle.matrix.test.tsx, RaffleInfoBands.tsx). Kind: copy/logic, no new screen, no layout change, no mockup (words only). Branch claude/raffle-cutoff-end-site. No switch: the DB side is already live when this ships (admin PR #2892 applied first); the code is safe if the new keys are missing.

Owner decision 2026-12-05: raffle entries stay open until the END of the night. The server now returns the close time per night. The Website must stop computing it.

## Change 1: src/modules/organiser/p3/events/raffle/raffleModel.ts
- `organiser_raffle_nights_v1` night objects now also carry `cutoff_at` (ISO UTC, ends in Z) and `cutoff_time` ('HH:MM', 24h, event timezone). Add `cutoffTime: string | null` to `RaffleNight` and read it in `parseNight` (`str(o.cutoff_time)`, null when absent or not matching /^\d{2}:\d{2}$/). Do not keep cutoff_at in the model unless a screen uses it.
- DELETE `closesAt(startLocal)` (the "start minus 2 hours" client rule). Replace with `closesAt(n: Pick<RaffleNight,'cutoffTime'>): string | null` that formats `cutoffTime` with the existing `pm()` helper ('22:00' -> '10pm', '03:00' -> '3am', '18:30' -> '6:30pm'); null when cutoffTime is null.
- Copy (plain words, replace the two "2 hours before the start" strings; grep the file for any other "2 hours"):
  - story `open`: `Nobody has entered yet. You can still close it${close ? ` until ${close}` : ' until the night ends'}.`
  - story `locked`: `Once anyone enters, you cannot close it here. Entries stay open until ${close ? close : 'the night ends'}. To cancel, message us.`
  - confirmOf open: `Dancers can enter until ${close ? `${close}, when the night ends` : 'the night ends'}.`
  - confirmOf close: keep as is, with the new `close` value (fallback ' until the night ends').
  - `past` story unchanged.
- Every call site that passed `n.startLocal` to closesAt now passes `n`.

## Change 2: src/components/raffles/RaffleInfoBands.tsx line ~16
`body: 'Winners are drawn before each night. We message you on WhatsApp.'` is no longer true (entries run to the end). New body, exactly: `'A winner is picked for each night. We message you on WhatsApp.'` Grep both repos' src for the old sentence and any other copy that says entries close before the start / "2 hours before" (src/hooks/useEventRaffleConfig.ts:7 is only a comment: update the comment to say the cutoff is the event end, default 2h only when the night has no end time).

## Change 3: tests (src/modules/organiser/p3/events/raffle/__tests__/raffle.matrix.test.tsx ~line 221)
Replace the "closing time is 2 hours before the start" test with: closesAt reads cutoffTime ('22:00' -> '10pm', '03:00' -> '3am', '18:30' -> '6:30pm', null -> null); a night with cutoffTime null gets the "until the night ends" fallback in story open, story locked and confirm open; parseNight of an old-shape night (no cutoff_time) still parses (cutoffTime null). Update night fixtures in the test file (add cutoff_time) only where a test needs it.

## Must hold
- Typed input is never lost; no other screen text changes. Dancer-facing countdown already reads server cutoff_at: do not touch it.
- No vitest on the PC: CI runs them. Run tsc only if allowed; otherwise say it was not run.
- Handover: docs/handover/raffle-cutoff-end-website.md with PR body (Verified / Not verified). Stop after the push and report.
